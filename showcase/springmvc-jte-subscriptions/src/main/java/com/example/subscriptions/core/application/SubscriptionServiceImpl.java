package com.example.subscriptions.core.application;

import com.example.subscriptions.core.application.mappers.*;
import com.example.subscriptions.core.domain.*;
import com.example.subscriptions.core.inbound.*;
import com.example.subscriptions.core.inbound.dtos.*;
import com.example.subscriptions.core.outbound.jpa.*;
import java.math.*;
import java.time.*;
import java.util.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Service Implementation for managing [Subscription].
 */
@Service
@Transactional
@lombok.AllArgsConstructor
public class SubscriptionServiceImpl implements SubscriptionService {

    private final Logger log = LoggerFactory.getLogger(getClass());

    private final SubscriptionServiceMapper subscriptionServiceMapper = SubscriptionServiceMapper.INSTANCE;

    private final SubscriptionRepository subscriptionRepository;

    public Subscription createSubscription(SubscribeInput input) {

        log.debug("[CRUD] Request to save Subscription: {}", input);
        var subscription = subscriptionServiceMapper.update(new Subscription(), input);
        subscription = subscriptionRepository.save(subscription);
        // TODO: may need to reload the entity to fetch relationships 'mapped by id'
        return subscription;
    }

    public Subscription pauseSubscription(Long id, PauseInput input) {

        log.debug("Request pauseSubscription: {} {}", id, input);

        var subscription = subscriptionRepository
                .findById(id)
                .map(existingSubscription -> {
                    SubscriptionTransitions.ensureCanPauseSubscription(existingSubscription);
                    subscriptionServiceMapper.update(existingSubscription, input);
                    existingSubscription.setStatus(SubscriptionStatus.PAUSED);
                    return existingSubscription;
                })
                .map(subscriptionRepository::save)
                .orElseThrow();
        return subscription;
    }

    public Subscription resumeSubscription(Long id) {

        log.debug("Request resumeSubscription: {}", id);

        var subscription = subscriptionRepository
                .findById(id)
                .map(existingSubscription -> {
                    SubscriptionTransitions.ensureCanResumeSubscription(existingSubscription);
                    existingSubscription.setStatus(SubscriptionStatus.ACTIVE);
                    return existingSubscription;
                })
                .map(subscriptionRepository::save)
                .orElseThrow();
        return subscription;
    }

    public Subscription cancelSubscription(Long id, CancelInput input) {

        log.debug("Request cancelSubscription: {} {}", id, input);

        var subscription = subscriptionRepository
                .findById(id)
                .map(existingSubscription -> {
                    SubscriptionTransitions.ensureCanCancelSubscription(existingSubscription);
                    subscriptionServiceMapper.update(existingSubscription, input);
                    existingSubscription.setStatus(SubscriptionStatus.CANCELLED);
                    return existingSubscription;
                })
                .map(subscriptionRepository::save)
                .orElseThrow();
        return subscription;
    }

    public Optional<Subscription> getSubscription(Long id) {

        log.debug("[CRUD] Request to get Subscription : {}", id);
        var subscription = subscriptionRepository.findById(id);
        return subscription;
    }

    public Page<Subscription> listSubscriptions(Pageable pageable) {

        log.debug("Request listSubscriptions: {}", pageable);

        var subscriptions = subscriptionRepository.findAll(pageable);
        return subscriptions;
    }
}
