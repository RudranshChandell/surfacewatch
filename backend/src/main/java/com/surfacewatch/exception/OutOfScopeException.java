package com.surfacewatch.exception;

public class OutOfScopeException extends RuntimeException {

    private final String target;

    public OutOfScopeException(String target, String message) {
        super(message);
        this.target = target;
    }

    public String getTarget() {
        return target;
    }
}
