package com.surfacewatch.messaging;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.surfacewatch.config.KafkaConfig;
import com.surfacewatch.dto.DiscoveryEventMessage;
import com.surfacewatch.model.ScanEventType;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;

import java.time.Instant;

@Slf4j
@Service
@RequiredArgsConstructor
public class DiscoveryEventPublisher {

    private final KafkaTemplate<String, String> kafkaTemplate;
    private final ObjectMapper objectMapper;

    public boolean publish(ScanEventType eventType, String domain, String summary, String payloadJson) {
        DiscoveryEventMessage message = new DiscoveryEventMessage(
                eventType,
                domain,
                summary,
                payloadJson,
                Instant.now()
        );
        try {
            String serialized = objectMapper.writeValueAsString(message);
            kafkaTemplate.send(KafkaConfig.DISCOVERY_TOPIC, domain, serialized)
                    .whenComplete((result, ex) -> {
                        if (ex != null) {
                            log.warn("Failed to publish Kafka discovery event [{} {}]: {}",
                                    eventType, domain, ex.getMessage());
                        } else {
                            log.debug("Published Kafka discovery event [{} {}] to partition {}",
                                    eventType, domain, result.getRecordMetadata().partition());
                        }
                    });
            return true;
        } catch (JsonProcessingException ex) {
            log.error("Failed to serialize discovery event for {}: {}", domain, ex.getMessage());
            return false;
        } catch (Exception ex) {
            log.warn("Kafka unavailable while publishing event [{} {}]: {}", eventType, domain, ex.getMessage());
            return false;
        }
    }
}
