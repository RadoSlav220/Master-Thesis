package com.thesis.orchestrator.repository;

import com.thesis.orchestrator.domain.Pipeline;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface PipelineRepository extends JpaRepository<Pipeline, UUID> {
}
