from app.application.use_cases import (
    DeleteEmailRequestHistoryItemUseCase,
    GetHealthStatusUseCase,
    ListEmailRequestsHistoryUseCase,
    QueueEmailRequestUseCase,
)
from app.infrastructure.email import DefaultDocumentContentExtractor
from app.infrastructure.messaging import (
    KafkaEmailRequestPublisher,
    KafkaProcessedEventConsumer,
)
from app.infrastructure.persistence import (
    SqlAlchemyEmailRequestRepository,
    SqlAlchemySessionManager,
)
from app.infrastructure.realtime import RequestStreamHub
from app.infrastructure.realtime import ProcessorFailureStore
from app.infrastructure.realtime import TransientEmailRequestStore
from app.infrastructure.settings import Settings


class AppContainer:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.session_manager = SqlAlchemySessionManager(database_url=settings.database_url)
        self.document_content_extractor = DefaultDocumentContentExtractor()
        self.request_stream_hub = RequestStreamHub()
        self.transient_email_request_store = TransientEmailRequestStore()
        self.processor_failure_store = ProcessorFailureStore()
        self.email_request_publisher = KafkaEmailRequestPublisher(
            bootstrap_servers=settings.kafka_bootstrap_servers,
            topic=settings.kafka_email_request_topic,
            client_id=settings.kafka_client_id,
        )
        self.email_request_repository = SqlAlchemyEmailRequestRepository(
            session_manager=self.session_manager,
        )
        self.processed_event_consumer = KafkaProcessedEventConsumer(
            bootstrap_servers=settings.kafka_bootstrap_servers,
            group_id=settings.backend_result_consumer_group,
            internal_result_topic=settings.kafka_internal_result_topic,
            gpt_result_topic=settings.kafka_gpt_result_topic,
            repository=self.email_request_repository,
            transient_store=self.transient_email_request_store,
            failure_store=self.processor_failure_store,
            stream_hub=self.request_stream_hub,
        )

    async def initialize(self) -> None:
        await self.session_manager.create_schema()
        await self.email_request_publisher.start()
        await self.processed_event_consumer.start()

    async def shutdown(self) -> None:
        await self.processed_event_consumer.stop()
        await self.email_request_publisher.stop()
        await self.session_manager.dispose()

    def build_get_health_status_use_case(self) -> GetHealthStatusUseCase:
        return GetHealthStatusUseCase()

    def build_queue_email_request_use_case(self) -> QueueEmailRequestUseCase:
        return QueueEmailRequestUseCase(
            email_request_publisher=self.email_request_publisher,
            email_request_repository=self.email_request_repository,
            email_request_runtime_store=self.transient_email_request_store,
            max_text_length=self.settings.max_text_length,
        )

    def build_list_email_requests_history_use_case(self) -> ListEmailRequestsHistoryUseCase:
        return ListEmailRequestsHistoryUseCase(
            email_request_repository=self.email_request_repository,
        )

    def build_delete_email_request_history_item_use_case(
        self,
    ) -> DeleteEmailRequestHistoryItemUseCase:
        return DeleteEmailRequestHistoryItemUseCase(
            email_request_repository=self.email_request_repository,
        )
