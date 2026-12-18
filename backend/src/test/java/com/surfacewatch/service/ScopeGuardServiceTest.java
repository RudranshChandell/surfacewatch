package com.surfacewatch.service;

import com.surfacewatch.exception.OutOfScopeException;
import com.surfacewatch.messaging.DiscoveryEventPublisher;
import com.surfacewatch.model.AllowlistEntry;
import com.surfacewatch.model.AuditAction;
import com.surfacewatch.model.AuditLog;
import com.surfacewatch.model.ScanEventType;
import com.surfacewatch.model.ScopeType;
import com.surfacewatch.repository.AllowlistEntryRepository;
import com.surfacewatch.repository.AuditLogRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class ScopeGuardServiceTest {

    @Mock
    private AllowlistEntryRepository allowlistEntryRepository;

    @Mock
    private AuditLogRepository auditLogRepository;

    @Mock
    private DiscoveryEventPublisher discoveryEventPublisher;

    private ScopeGuardService scopeGuardService;

    private AllowlistEntry bankDomainEntry;
    private AllowlistEntry cidrEntry;

    @BeforeEach
    void setUp() {
        scopeGuardService = new ScopeGuardService(
                allowlistEntryRepository,
                auditLogRepository,
                discoveryEventPublisher
        );

        bankDomainEntry = AllowlistEntry.builder()
                .id(1L)
                .target("aurum-bank-mock.in")
                .scopeType(ScopeType.DOMAIN)
                .owner("Aurum Small Finance Bank")
                .addedBy("system-seeder")
                .active(true)
                .build();

        cidrEntry = AllowlistEntry.builder()
                .id(2L)
                .target("10.20.30.0/24")
                .scopeType(ScopeType.CIDR)
                .owner("Aurum Internal Lab")
                .addedBy("admin")
                .active(true)
                .build();
    }

    @Test
    void allowlistedSubdomainPassesAndWritesAllowedAuditLog() {
        when(allowlistEntryRepository.findByActiveTrue()).thenReturn(List.of(bankDomainEntry));

        AllowlistEntry matched = scopeGuardService.assertAllowed("https://api.aurum-bank-mock.in/v1", "tester");

        assertThat(matched.getTarget()).isEqualTo("aurum-bank-mock.in");

        ArgumentCaptor<AuditLog> captor = ArgumentCaptor.forClass(AuditLog.class);
        verify(auditLogRepository).save(captor.capture());
        assertThat(captor.getValue().getAction()).isEqualTo(AuditAction.TARGET_ALLOWED);
        assertThat(captor.getValue().getTarget()).isEqualTo("api.aurum-bank-mock.in");
        verifyNoInteractions(discoveryEventPublisher);
    }

    @Test
    void outOfScopeDomainThrowsOutOfScopeExceptionAndLogsBlockedAudit() {
        when(allowlistEntryRepository.findByActiveTrue()).thenReturn(List.of(bankDomainEntry));

        assertThatThrownBy(() -> scopeGuardService.assertAllowed("evil-external.com", "tester"))
                .isInstanceOf(OutOfScopeException.class)
                .hasMessageContaining("passive and authorised-only")
                .hasMessageContaining("evil-external.com");

        ArgumentCaptor<AuditLog> captor = ArgumentCaptor.forClass(AuditLog.class);
        verify(auditLogRepository).save(captor.capture());
        assertThat(captor.getValue().getAction()).isEqualTo(AuditAction.TARGET_BLOCKED);
        assertThat(captor.getValue().getTarget()).isEqualTo("evil-external.com");

        verify(discoveryEventPublisher).publish(
                eq(ScanEventType.TARGET_BLOCKED),
                eq("evil-external.com"),
                any(),
                any()
        );
    }

    @Test
    void lookalikeSuffixSpoofingDomainIsBlocked() {
        when(allowlistEntryRepository.findByActiveTrue()).thenReturn(List.of(bankDomainEntry));

        assertThatThrownBy(() -> scopeGuardService.assertAllowed("evilaurum-bank-mock.in", "tester"))
                .isInstanceOf(OutOfScopeException.class);
    }

    @Test
    void cidrAllowsMatchingIpAndBlocksOutsideIp() {
        when(allowlistEntryRepository.findByActiveTrue()).thenReturn(List.of(cidrEntry));

        AllowlistEntry matched = scopeGuardService.assertAllowed("10.20.30.42", "tester");
        assertThat(matched.getTarget()).isEqualTo("10.20.30.0/24");

        assertThatThrownBy(() -> scopeGuardService.assertAllowed("10.20.31.42", "tester"))
                .isInstanceOf(OutOfScopeException.class);
    }
}
