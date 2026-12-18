package com.surfacewatch.config;

import org.apache.kafka.clients.admin.NewTopic;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.config.TopicBuilder;

@Configuration
public class KafkaConfig {

    public static final String DISCOVERY_TOPIC = "surfacewatch.discovery.events";

    @Bean
    @ConditionalOnProperty(name = "spring.kafka.admin.auto-create", havingValue = "true", matchIfMissing = true)
    public NewTopic discoveryEventsTopic() {
        return TopicBuilder.name(DISCOVERY_TOPIC)
                .partitions(3)
                .replicas(1)
                .build();
    }
}
