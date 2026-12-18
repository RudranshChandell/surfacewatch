package com.surfacewatch.controller;

import com.surfacewatch.exception.OutOfScopeException;
import com.surfacewatch.service.DiscoveryService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(ScanController.class)
class ScanControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private DiscoveryService discoveryService;

    @Test
    void outOfScopeTargetReturns403ForbiddenWithJsonMessage() throws Exception {
        when(discoveryService.discover(any(), any()))
                .thenThrow(new OutOfScopeException(
                        "evil-external.com",
                        "SurfaceWatch is passive and authorised-only. Target 'evil-external.com' is not on the active scope allowlist."
                ));

        mockMvc.perform(post("/api/scans/discover")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"target\":\"evil-external.com\",\"mode\":\"mock\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value("OUT_OF_SCOPE"))
                .andExpect(jsonPath("$.target").value("evil-external.com"))
                .andExpect(jsonPath("$.message").value("SurfaceWatch is passive and authorised-only. Target 'evil-external.com' is not on the active scope allowlist."));
    }
}
