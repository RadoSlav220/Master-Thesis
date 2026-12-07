package com.thesis.orchestrator.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.Instant;
import java.util.UUID;

/**
 * A feature-engineering pipeline authored on the Pipelines canvas: a directed acyclic graph of
 * source (cleaned dataset) nodes and feature-step nodes connected by edges. The whole graph is
 * stored as an opaque JSON blob — its shape is owned by the frontend ({@code {nodes, edges}}) —
 * because the orchestrator only persists and serves it; GraFlex has no multi-node pipeline object.
 */
@Entity
@Table(name = "pipelines")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Pipeline {

    @Id
    @GeneratedValue
    private UUID id;

    @Column(nullable = false)
    private String name;

    @Column(columnDefinition = "text")
    private String description;

    /** The DAG as JSON ({@code {nodes, edges}}); opaque to the backend, owned by the frontend. */
    @Column(columnDefinition = "text")
    private String graph;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @Column
    private Instant updatedAt;
}
