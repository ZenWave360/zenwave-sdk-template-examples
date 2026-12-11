package com.example.subscriptions.core.domain;

import java.util.Arrays;

public final class SubscriptionTransitions {

    private SubscriptionTransitions() {}

    public static void ensureCanPauseSubscription(Subscription entity) {
        require("pauseSubscription", entity, SubscriptionStatus.ACTIVE);
    }

    public static void ensureCanResumeSubscription(Subscription entity) {
        require("resumeSubscription", entity, SubscriptionStatus.PAUSED);
    }

    public static void ensureCanCancelSubscription(Subscription entity) {
        require("cancelSubscription", entity, SubscriptionStatus.ACTIVE, SubscriptionStatus.PAUSED);
    }

    private static void require(String command, Subscription entity, SubscriptionStatus... allowed) {
        var current = entity.getStatus();
        for (var state : allowed) {
            if (current != null && current == state) {
                return;
            }
        }
        throw new InvalidStateTransitionException(
                entity.getClass().getSimpleName(), entity.getId(), null, command, current, Arrays.asList(allowed));
    }

    public static class InvalidStateTransitionException extends IllegalStateException {

        public InvalidStateTransitionException(
                String entityType,
                Object entityId,
                Object naturalId,
                String operation,
                Object currentState,
                java.util.Collection<?> allowedStates) {
            super("Invalid state transition for " + entityType + " ("
                    + (naturalId != null ? naturalId : "id=" + entityId) + ")" + ": operation '" + operation
                    + "' not allowed from state " + currentState + ", allowed states: " + allowedStates);
        }
    }
}
