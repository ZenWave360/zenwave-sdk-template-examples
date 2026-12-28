package com.example.subscriptions.infrastructure.jpa.inmemory;

import com.example.subscriptions.core.domain.*;
import com.example.subscriptions.core.outbound.jpa.SubscriptionRepository;
import java.math.*;
import java.time.*;
import java.util.*;

public class SubscriptionRepositoryInMemory extends InMemoryJpaRepository<Subscription>
        implements SubscriptionRepository {}
