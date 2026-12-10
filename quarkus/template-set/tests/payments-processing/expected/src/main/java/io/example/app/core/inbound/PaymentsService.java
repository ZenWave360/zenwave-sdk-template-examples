package io.example.app.core.inbound;

import io.example.app.core.domain.*;
import io.example.app.core.inbound.dtos.*;
import java.math.*;
import java.time.*;
import java.util.*;

/**
 * Inbound service port for managing [Payment].
 */
public interface PaymentsService {

    /**
     *
     *
     * With Events: [PaymentAuthorized].
     *
     */
    public Payment authorizePayment(AuthorizePaymentInput input);

    /**
     *
     *
     * With Events: [[PaymentDeclined, PaymentVoided]].
     *
     */
    public Payment declinePayment(AuthorizePaymentInput input);
}
