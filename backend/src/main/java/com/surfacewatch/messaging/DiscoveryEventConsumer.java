package com.surfacewatch.messaging;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.surfacewatch.config.KafkaConfig;
import com.surfacewatch.dto.DiscoveryEventMessage;
import com.surfacewatch.model.AuditAction;
import com.surfacewatch.model.AuditLog;
import com.surfacewatch.model.ScanEvent;
import com.surfacewatch.repository.AuditLogRepository;
import com.surfacewatch.repository.ScanEventRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Service;

import java.time.Instant;

@Slf4j
@Service
@RequiredArgsConstructor
public class DiscoveryEventConsumer {

    private static final String REDIS_TOTAL_KEY = "surfacewatch:stats:events:total";
    private static final String REDIS_TYPE_PREFIX = "surfacewatch:stats:events:";
    private static final String REDIS_LAST_EVENT_KEY = "surfacewatch:stats:last_event_at";

    private final ObjectMapper objectMapper;
    private final ScanEventRepository scanEventRepository;
    private final AuditLogRepository auditLogRepository;
    private final StringRedisTemplate redisTemplate;

    @KafkaListener(
            topics = KafkaConfig.DISCOVERY_TOPIC,
            groupId = "${spring.kafka.consumer.group-id:surfacewatch-group}"
    )
    public void consume(String rawMessage) {
        try {
            DiscoveryEventMessage message = objectMapper.readValue(rawMessage, DiscoveryEventMessage.class);
            Instant eventTime = message.createdAt() != null ? message.createdAt() : Instant.now();

            ScanEvent saved = scanEventRepository.save(ScanEvent.builder()
                    .eventType(message.eventType())
                    .domain(message.domain())
                    .summary(message.summary())
                    .payloadJson(message.payloadJson())
                    .createdAt(eventTime)
                    .build());

            auditLogRepository.save(AuditLog.builder()
                    .action(AuditAction.DISCOVERY_EVENT)
                    .target(message.domain())
                    .actor("kafka-consumer")
                    .details(message.eventType() + ": " + message.summary())
                    .timestamp(Instant.now())
                    .build());

            updateRedisCounters(saved);
        } catch (Exception ex) {
            log.error("Failed to process Kafka discovery event payload {}: {}", rawMessage, ex.getMessage());
        }
    }

    private void updateRedisCounters(ScanEvent event) {
        try {
            redisTemplate.opsForValue().increment(REDIS_TOTAL_KEY);
            redisTemplate.opsForValue().increment(REDIS_TYPE_PREFIX + event.getEventType().name());
            redisTemplate.opsForValue().set(REDIS_LAST_EVENT_KEY, event.getCreatedAt().toString());
        } catch (Exception ex) {
            log.warn("Redis unavailable while updating event counters for {}: {}",
                    event.getDomain(), ex.getMessage());
        }
    }
}
