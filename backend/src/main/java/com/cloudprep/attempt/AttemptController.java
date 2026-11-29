package com.cloudprep.attempt;

import com.cloudprep.attempt.AttemptDtos.*;
import com.cloudprep.security.AuthUser;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/attempts")
public class AttemptController {

    private final AttemptService service;

    public AttemptController(AttemptService service) {
        this.service = service;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public AttemptSession start(@AuthenticationPrincipal AuthUser me, @Valid @RequestBody StartAttemptRequest req) {
        return service.start(me.id(), req);
    }

    @GetMapping
    public List<AttemptSummary> history(@AuthenticationPrincipal AuthUser me) {
        return service.history(me.id());
    }

    @GetMapping("/{id}")
    public AttemptSession session(@AuthenticationPrincipal AuthUser me, @PathVariable Long id) {
        return service.getSession(me.id(), id);
    }

    @PutMapping("/{id}/questions/{questionId}")
    public SavedAnswer saveAnswer(@AuthenticationPrincipal AuthUser me, @PathVariable Long id,
                                  @PathVariable Long questionId, @RequestBody SaveAnswerRequest req) {
        return service.saveAnswer(me.id(), id, questionId, req);
    }

    @PostMapping("/{id}/questions/{questionId}/check")
    public CheckResult check(@AuthenticationPrincipal AuthUser me, @PathVariable Long id, @PathVariable Long questionId) {
        return service.check(me.id(), id, questionId);
    }

    @PostMapping("/{id}/submit")
    public AttemptResult submit(@AuthenticationPrincipal AuthUser me, @PathVariable Long id) {
        return service.submit(me.id(), id);
    }

    @GetMapping("/{id}/result")
    public AttemptResult result(@AuthenticationPrincipal AuthUser me, @PathVariable Long id) {
        return service.result(me.id(), id);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void abandon(@AuthenticationPrincipal AuthUser me, @PathVariable Long id) {
        service.abandon(me.id(), id);
    }
}
