package io.example.app.core.inbound.dtos;

import io.example.app.core.domain.*;
import jakarta.validation.constraints.*;
import java.io.Serializable;
import java.math.*;
import java.time.*;
import java.util.*;

/**
 * AddressInput.
 */
public class AddressInput implements Serializable {

    private String street;

    private String city;

    private String state;

    private String zip;

    public String getStreet() {
        return street;
    }

    public AddressInput setStreet(String street) {
        this.street = street;
        return this;
    }

    public String getCity() {
        return city;
    }

    public AddressInput setCity(String city) {
        this.city = city;
        return this;
    }

    public String getState() {
        return state;
    }

    public AddressInput setState(String state) {
        this.state = state;
        return this;
    }

    public String getZip() {
        return zip;
    }

    public AddressInput setZip(String zip) {
        this.zip = zip;
        return this;
    }
}
