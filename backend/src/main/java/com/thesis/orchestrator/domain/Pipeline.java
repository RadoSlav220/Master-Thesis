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
 * A pipeline authored on the Pipelines tab: its named inputs (each a dataset with the cleaning
 * and feature recipes, by {@code name@version}, applied to it) and the training stage modelled
 * over them (GraFlex training blocks, optimisation, split). The training stage is modelled and
 * validated only — not executed yet. The whole spec is stored as an opaque JSON blob, owned by
 * the frontend, because the orchestrator only persists and serves it; the recipes it points to
 * live in GraFlex's registry.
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

    /** The pipeline spec as JSON (inputs + training stage); opaque to the backend, owned by the frontend. */
    @Column(columnDefinition = "text")
    private String graph;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @Column
    private Instant updatedAt;
}
