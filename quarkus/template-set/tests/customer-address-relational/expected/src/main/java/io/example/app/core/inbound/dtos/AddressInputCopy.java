package io.example.app.core.inbound.dtos;

import io.example.app.core.domain.*;
import jakarta.validation.constraints.*;
import java.io.Serializable;
import java.math.*;
import java.time.*;
import java.util.*;

/**
 * AddressInputCopy.
 */
public class AddressInputCopy implements Serializable {

    private String street;

    private String city;

    private String state;

    private String zip;

    private AddressType type;

    public String getStreet() {
        return street;
    }

    public AddressInputCopy setStreet(String street) {
        this.street = street;
        return this;
    }

    public String getCity() {
        return city;
    }

    public AddressInputCopy setCity(String city) {
        this.city = city;
        return this;
    }

    public String getState() {
        return state;
    }

    public AddressInputCopy setState(String state) {
        this.state = state;
        return this;
    }

    public String getZip() {
        return zip;
    }

    public AddressInputCopy setZip(String zip) {
        this.zip = zip;
        return this;
    }

    public AddressType getType() {
        return type;
    }

    public AddressInputCopy setType(AddressType type) {
        this.type = type;
        return this;
    }
}
