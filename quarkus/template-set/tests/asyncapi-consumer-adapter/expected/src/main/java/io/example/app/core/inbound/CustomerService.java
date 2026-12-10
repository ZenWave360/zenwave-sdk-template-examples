package io.example.app.core.inbound;

import io.example.app.core.domain.*;
import io.example.app.core.inbound.dtos.*;
import java.math.*;
import java.time.*;
import java.util.*;

/**
 * Inbound service port for managing [Customer].
 */
public interface CustomerService {

    /**
     *
     *
     */
    public void createCustomer(CustomerInput input);
}
