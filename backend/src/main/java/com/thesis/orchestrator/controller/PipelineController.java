package com.thesis.orchestrator.controller;

import com.thesis.orchestrator.dto.PipelineRequest;
import com.thesis.orchestrator.dto.PipelineResponse;
import com.thesis.orchestrator.service.PipelineService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/pipelines")
@RequiredArgsConstructor
public class PipelineController {

    private final PipelineService pipelineService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public PipelineResponse create(@Valid @RequestBody PipelineRequest request) {
        return pipelineService.create(request);
    }

    @GetMapping
    public List<PipelineResponse> getAll() {
        return pipelineService.getAll();
    }

    @GetMapping("/{id}")
    public PipelineResponse getById(@PathVariable UUID id) {
        return pipelineService.getById(id);
    }

    @PutMapping("/{id}")
    public PipelineResponse update(@PathVariable UUID id, @Valid @RequestBody PipelineRequest request) {
        return pipelineService.update(id, request);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id) {
        pipelineService.delete(id);
    }
}
