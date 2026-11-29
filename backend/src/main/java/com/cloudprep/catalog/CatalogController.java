package com.cloudprep.catalog;

import com.cloudprep.catalog.CatalogDtos.*;
import com.cloudprep.security.AuthUser;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
public class CatalogController {

    private final CatalogService service;

    public CatalogController(CatalogService service) {
        this.service = service;
    }

    /** Public: shown on the landing page before login. */
    @GetMapping("/api/public/certifications")
    public List<CertificationCard> publicCertifications() {
        return service.activeCertifications();
    }

    @GetMapping("/api/certifications")
    public List<CertificationCard> certifications() {
        return service.activeCertifications();
    }

    @GetMapping("/api/certifications/{id}")
    public CertificationDetail certification(@AuthenticationPrincipal AuthUser me, @PathVariable Long id) {
        return service.certification(me.id(), id);
    }

    @GetMapping("/api/dashboard")
    public Dashboard dashboard(@AuthenticationPrincipal AuthUser me) {
        return service.dashboard(me.id());
    }
}
