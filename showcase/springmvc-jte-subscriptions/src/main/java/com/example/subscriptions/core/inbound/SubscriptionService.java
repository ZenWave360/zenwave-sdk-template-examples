package com.example.subscriptions.core.inbound;

import com.example.subscriptions.core.domain.*;
import com.example.subscriptions.core.inbound.dtos.*;
import java.math.*;
import java.time.*;
import java.util.*;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

/**
 * Inbound Service Port for managing [Subscription].
 */
public interface SubscriptionService {

    /**
     *
     *
     */
    public Subscription createSubscription(SubscribeInput input);
    /**
     *
     *
     */
    public Subscription pauseSubscription(Long id, PauseInput input);
    /**
     *
     *
     */
    public Subscription resumeSubscription(Long id);
    /**
     *
     *
     */
    public Subscription cancelSubscription(Long id, CancelInput input);
    /**
     *
     *
     */
    public Optional<Subscription> getSubscription(Long id);
    /**
     *
     *
     */
    public Page<Subscription> listSubscriptions(Pageable pageable);
}
