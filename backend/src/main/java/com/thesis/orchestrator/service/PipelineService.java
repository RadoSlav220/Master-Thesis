package com.thesis.orchestrator.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.thesis.orchestrator.domain.Pipeline;
import com.thesis.orchestrator.dto.PipelineRequest;
import com.thesis.orchestrator.dto.PipelineResponse;
import com.thesis.orchestrator.exception.NotFoundException;
import com.thesis.orchestrator.repository.PipelineRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

/**
 * CRUD over feature-engineering pipelines (the DAGs authored on the Pipelines canvas). The DAG is
 * held as opaque JSON text; this service only serializes it in and out, never interpreting it.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class PipelineService {

    private final PipelineRepository pipelineRepository;
    private final ObjectMapper objectMapper;

    public PipelineResponse create(PipelineRequest request) {
        Pipeline pipeline = Pipeline.builder()
                .name(request.name())
                .description(request.description())
                .graph(serializeGraph(request.graph()))
                .createdAt(Instant.now())
                .build();
        return PipelineResponse.from(pipelineRepository.save(pipeline), objectMapper);
    }

    @Transactional(readOnly = true)
    public List<PipelineResponse> getAll() {
        return pipelineRepository.findAll().stream()
                .map(pipeline -> PipelineResponse.from(pipeline, objectMapper))
                .toList();
    }

    @Transactional(readOnly = true)
    public PipelineResponse getById(UUID id) {
        return PipelineResponse.from(find(id), objectMapper);
    }

    public PipelineResponse update(UUID id, PipelineRequest request) {
        Pipeline pipeline = find(id);
        pipeline.setName(request.name());
        pipeline.setDescription(request.description());
        pipeline.setGraph(serializeGraph(request.graph()));
        pipeline.setUpdatedAt(Instant.now());
        return PipelineResponse.from(pipelineRepository.save(pipeline), objectMapper);
    }

    public void delete(UUID id) {
        pipelineRepository.delete(find(id));
    }

    private Pipeline find(UUID id) {
        return pipelineRepository.findById(id)
                .orElseThrow(() -> new NotFoundException("Pipeline not found: " + id));
    }

    /** Serializes the graph tree to text for storage; null stays null. */
    private String serializeGraph(JsonNode graph) {
        return graph == null || graph.isNull() ? null : graph.toString();
    }
}
