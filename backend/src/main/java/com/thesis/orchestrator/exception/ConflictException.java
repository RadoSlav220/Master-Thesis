package com.thesis.orchestrator.exception;

/**
 * Raised when a request clashes with existing state (an HTTP 409), e.g. saving a new
 * cleaning recipe under a name that is already taken.
 */
public class ConflictException extends RuntimeException {
    public ConflictException(String message) {
        super(message);
    }
}
