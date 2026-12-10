package io.example.app.core.inbound.dtos;

import io.example.app.core.domain.*;
import jakarta.validation.constraints.*;
import java.io.Serializable;
import java.math.*;
import java.time.*;
import java.util.*;

/**
 * CustomerInput.
 */
public class CustomerInput implements Serializable {

    @NotNull
    private String username;

    private List<String> tags = new ArrayList<>();

    @NotNull
    @Pattern(regexp = "^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+.[a-zA-Z]{2,4}$")
    private String email;

    private List<AddressInput> address = new ArrayList<>();

    public CustomerInput addTags(String tags) {
        this.tags.add(tags);
        return this;
    }

    public CustomerInput addAddress(AddressInput address) {
        this.address.add(address);
        return this;
    }

    public String getUsername() {
        return username;
    }

    public CustomerInput setUsername(String username) {
        this.username = username;
        return this;
    }

    public List<String> getTags() {
        return tags;
    }

    public CustomerInput setTags(List<String> tags) {
        this.tags = tags;
        return this;
    }

    public String getEmail() {
        return email;
    }

    public CustomerInput setEmail(String email) {
        this.email = email;
        return this;
    }

    public List<AddressInput> getAddress() {
        return address;
    }

    public CustomerInput setAddress(List<AddressInput> address) {
        this.address = address;
        return this;
    }
}
