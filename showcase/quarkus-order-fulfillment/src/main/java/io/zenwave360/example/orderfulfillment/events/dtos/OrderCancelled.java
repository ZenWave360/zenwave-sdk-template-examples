
package io.zenwave360.example.orderfulfillment.events.dtos;

import java.io.Serializable;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import javax.annotation.processing.Generated;
import com.fasterxml.jackson.annotation.JsonAnyGetter;
import com.fasterxml.jackson.annotation.JsonAnySetter;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonPropertyDescription;
import com.fasterxml.jackson.annotation.JsonPropertyOrder;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

@JsonInclude(JsonInclude.Include.NON_NULL)
@JsonPropertyOrder({
    "orderNumber",
    "status",
    "totalAmount",
    "currency",
    "paymentReference",
    "trackingNumber",
    "items",
    "id",
    "version"
})
@Generated("jsonschema2pojo")
public class OrderCancelled implements Serializable
{

    /**
     * prefix doc comment
     * (Required)
     * 
     */
    @JsonProperty("orderNumber")
    @JsonPropertyDescription("prefix doc comment")
    @Size(max = 36)
    @NotNull
    private String orderNumber;
    /**
     * 
     * (Required)
     * 
     */
    @JsonProperty("status")
    @NotNull
    private OrderStatus status;
    /**
     * 
     * (Required)
     * 
     */
    @JsonProperty("totalAmount")
    @NotNull
    private Double totalAmount;
    /**
     * 
     * (Required)
     * 
     */
    @JsonProperty("currency")
    @Size(max = 3)
    @NotNull
    private String currency;
    @JsonProperty("paymentReference")
    private String paymentReference;
    /**
     * 
     */
    @JsonProperty("trackingNumber")
    @JsonPropertyDescription("")
    private String trackingNumber;
    @JsonProperty("items")
    @Size(min = 1)
    private List<@Valid OrderItem> items = new ArrayList<OrderItem>();
    @JsonProperty("id")
    private Long id;
    @JsonProperty("version")
    private Long version;
    @JsonIgnore
    private Map<String, @Valid Object> additionalProperties = new LinkedHashMap<String, Object>();
    protected final static Object NOT_FOUND_VALUE = new Object();
    private final static long serialVersionUID = -633757960739605785L;

    /**
     * prefix doc comment
     * (Required)
     * 
     */
    @JsonProperty("orderNumber")
    public String getOrderNumber() {
        return orderNumber;
    }

    /**
     * prefix doc comment
     * (Required)
     * 
     */
    @JsonProperty("orderNumber")
    public void setOrderNumber(String orderNumber) {
        this.orderNumber = orderNumber;
    }

    public OrderCancelled withOrderNumber(String orderNumber) {
        this.orderNumber = orderNumber;
        return this;
    }

    /**
     * 
     * (Required)
     * 
     */
    @JsonProperty("status")
    public OrderStatus getStatus() {
        return status;
    }

    /**
     * 
     * (Required)
     * 
     */
    @JsonProperty("status")
    public void setStatus(OrderStatus status) {
        this.status = status;
    }

    public OrderCancelled withStatus(OrderStatus status) {
        this.status = status;
        return this;
    }

    /**
     * 
     * (Required)
     * 
     */
    @JsonProperty("totalAmount")
    public Double getTotalAmount() {
        return totalAmount;
    }

    /**
     * 
     * (Required)
     * 
     */
    @JsonProperty("totalAmount")
    public void setTotalAmount(Double totalAmount) {
        this.totalAmount = totalAmount;
    }

    public OrderCancelled withTotalAmount(Double totalAmount) {
        this.totalAmount = totalAmount;
        return this;
    }

    /**
     * 
     * (Required)
     * 
     */
    @JsonProperty("currency")
    public String getCurrency() {
        return currency;
    }

    /**
     * 
     * (Required)
     * 
     */
    @JsonProperty("currency")
    public void setCurrency(String currency) {
        this.currency = currency;
    }

    public OrderCancelled withCurrency(String currency) {
        this.currency = currency;
        return this;
    }

    @JsonProperty("paymentReference")
    public String getPaymentReference() {
        return paymentReference;
    }

    @JsonProperty("paymentReference")
    public void setPaymentReference(String paymentReference) {
        this.paymentReference = paymentReference;
    }

    public OrderCancelled withPaymentReference(String paymentReference) {
        this.paymentReference = paymentReference;
        return this;
    }

    /**
     * 
     */
    @JsonProperty("trackingNumber")
    public String getTrackingNumber() {
        return trackingNumber;
    }

    /**
     * 
     */
    @JsonProperty("trackingNumber")
    public void setTrackingNumber(String trackingNumber) {
        this.trackingNumber = trackingNumber;
    }

    public OrderCancelled withTrackingNumber(String trackingNumber) {
        this.trackingNumber = trackingNumber;
        return this;
    }

    @JsonProperty("items")
    public List<OrderItem> getItems() {
        return items;
    }

    @JsonProperty("items")
    public void setItems(List<OrderItem> items) {
        this.items = items;
    }

    public OrderCancelled withItems(List<OrderItem> items) {
        this.items = items;
        return this;
    }

    @JsonProperty("id")
    public Long getId() {
        return id;
    }

    @JsonProperty("id")
    public void setId(Long id) {
        this.id = id;
    }

    public OrderCancelled withId(Long id) {
        this.id = id;
        return this;
    }

    @JsonProperty("version")
    public Long getVersion() {
        return version;
    }

    @JsonProperty("version")
    public void setVersion(Long version) {
        this.version = version;
    }

    public OrderCancelled withVersion(Long version) {
        this.version = version;
        return this;
    }

    @JsonAnyGetter
    public Map<String, Object> getAdditionalProperties() {
        return this.additionalProperties;
    }

    @JsonAnySetter
    public void setAdditionalProperty(String name, Object value) {
        this.additionalProperties.put(name, value);
    }

    public OrderCancelled withAdditionalProperty(String name, Object value) {
        this.additionalProperties.put(name, value);
        return this;
    }

    protected boolean declaredProperty(String name, Object value) {
        if ("orderNumber".equals(name)) {
            if (value instanceof String) {
                setOrderNumber(((String) value));
            } else {
                throw new IllegalArgumentException(("property \"orderNumber\" is of type \"java.lang.String\", but got "+ value.getClass().toString()));
            }
            return true;
        } else {
            if ("status".equals(name)) {
                if (value instanceof OrderStatus) {
                    setStatus(((OrderStatus) value));
                } else {
                    throw new IllegalArgumentException(("property \"status\" is of type \"io.zenwave360.example.orderfulfillment.events.dtos.OrderStatus\", but got "+ value.getClass().toString()));
                }
                return true;
            } else {
                if ("totalAmount".equals(name)) {
                    if (value instanceof Double) {
                        setTotalAmount(((Double) value));
                    } else {
                        throw new IllegalArgumentException(("property \"totalAmount\" is of type \"java.lang.Double\", but got "+ value.getClass().toString()));
                    }
                    return true;
                } else {
                    if ("currency".equals(name)) {
                        if (value instanceof String) {
                            setCurrency(((String) value));
                        } else {
                            throw new IllegalArgumentException(("property \"currency\" is of type \"java.lang.String\", but got "+ value.getClass().toString()));
                        }
                        return true;
                    } else {
                        if ("paymentReference".equals(name)) {
                            if (value instanceof String) {
                                setPaymentReference(((String) value));
                            } else {
                                throw new IllegalArgumentException(("property \"paymentReference\" is of type \"java.lang.String\", but got "+ value.getClass().toString()));
                            }
                            return true;
                        } else {
                            if ("trackingNumber".equals(name)) {
                                if (value instanceof String) {
                                    setTrackingNumber(((String) value));
                                } else {
                                    throw new IllegalArgumentException(("property \"trackingNumber\" is of type \"java.lang.String\", but got "+ value.getClass().toString()));
                                }
                                return true;
                            } else {
                                if ("items".equals(name)) {
                                    if (value instanceof List) {
                                        setItems(((List<@Valid OrderItem> ) value));
                                    } else {
                                        throw new IllegalArgumentException(("property \"items\" is of type \"java.util.List<io.zenwave360.example.orderfulfillment.events.dtos.OrderItem>\", but got "+ value.getClass().toString()));
                                    }
                                    return true;
                                } else {
                                    if ("id".equals(name)) {
                                        if (value instanceof Long) {
                                            setId(((Long) value));
                                        } else {
                                            throw new IllegalArgumentException(("property \"id\" is of type \"java.lang.Long\", but got "+ value.getClass().toString()));
                                        }
                                        return true;
                                    } else {
                                        if ("version".equals(name)) {
                                            if (value instanceof Long) {
                                                setVersion(((Long) value));
                                            } else {
                                                throw new IllegalArgumentException(("property \"version\" is of type \"java.lang.Long\", but got "+ value.getClass().toString()));
                                            }
                                            return true;
                                        } else {
                                            return false;
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    protected Object declaredPropertyOrNotFound(String name, Object notFoundValue) {
        if ("orderNumber".equals(name)) {
            return getOrderNumber();
        } else {
            if ("status".equals(name)) {
                return getStatus();
            } else {
                if ("totalAmount".equals(name)) {
                    return getTotalAmount();
                } else {
                    if ("currency".equals(name)) {
                        return getCurrency();
                    } else {
                        if ("paymentReference".equals(name)) {
                            return getPaymentReference();
                        } else {
                            if ("trackingNumber".equals(name)) {
                                return getTrackingNumber();
                            } else {
                                if ("items".equals(name)) {
                                    return getItems();
                                } else {
                                    if ("id".equals(name)) {
                                        return getId();
                                    } else {
                                        if ("version".equals(name)) {
                                            return getVersion();
                                        } else {
                                            return notFoundValue;
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    @SuppressWarnings({
        "unchecked"
    })
    public<T >T get(String name) {
        Object value = declaredPropertyOrNotFound(name, OrderCancelled.NOT_FOUND_VALUE);
        if (OrderCancelled.NOT_FOUND_VALUE!= value) {
            return ((T) value);
        } else {
            return ((T) getAdditionalProperties().get(name));
        }
    }

    public void set(String name, Object value) {
        if (!declaredProperty(name, value)) {
            getAdditionalProperties().put(name, ((Object) value));
        }
    }

    public OrderCancelled with(String name, Object value) {
        if (!declaredProperty(name, value)) {
            getAdditionalProperties().put(name, ((Object) value));
        }
        return this;
    }

    @Override
    public String toString() {
        StringBuilder sb = new StringBuilder();
        sb.append(OrderCancelled.class.getName()).append('@').append(Integer.toHexString(System.identityHashCode(this))).append('[');
        sb.append("orderNumber");
        sb.append('=');
        sb.append(((this.orderNumber == null)?"<null>":this.orderNumber));
        sb.append(',');
        sb.append("status");
        sb.append('=');
        sb.append(((this.status == null)?"<null>":this.status));
        sb.append(',');
        sb.append("totalAmount");
        sb.append('=');
        sb.append(((this.totalAmount == null)?"<null>":this.totalAmount));
        sb.append(',');
        sb.append("currency");
        sb.append('=');
        sb.append(((this.currency == null)?"<null>":this.currency));
        sb.append(',');
        sb.append("paymentReference");
        sb.append('=');
        sb.append(((this.paymentReference == null)?"<null>":this.paymentReference));
        sb.append(',');
        sb.append("trackingNumber");
        sb.append('=');
        sb.append(((this.trackingNumber == null)?"<null>":this.trackingNumber));
        sb.append(',');
        sb.append("items");
        sb.append('=');
        sb.append(((this.items == null)?"<null>":this.items));
        sb.append(',');
        sb.append("id");
        sb.append('=');
        sb.append(((this.id == null)?"<null>":this.id));
        sb.append(',');
        sb.append("version");
        sb.append('=');
        sb.append(((this.version == null)?"<null>":this.version));
        sb.append(',');
        sb.append("additionalProperties");
        sb.append('=');
        sb.append(((this.additionalProperties == null)?"<null>":this.additionalProperties));
        sb.append(',');
        if (sb.charAt((sb.length()- 1)) == ',') {
            sb.setCharAt((sb.length()- 1), ']');
        } else {
            sb.append(']');
        }
        return sb.toString();
    }

    @Override
    public int hashCode() {
        int result = 1;
        result = ((result* 31)+((this.totalAmount == null)? 0 :this.totalAmount.hashCode()));
        result = ((result* 31)+((this.orderNumber == null)? 0 :this.orderNumber.hashCode()));
        result = ((result* 31)+((this.paymentReference == null)? 0 :this.paymentReference.hashCode()));
        result = ((result* 31)+((this.currency == null)? 0 :this.currency.hashCode()));
        result = ((result* 31)+((this.id == null)? 0 :this.id.hashCode()));
        result = ((result* 31)+((this.additionalProperties == null)? 0 :this.additionalProperties.hashCode()));
        result = ((result* 31)+((this.trackingNumber == null)? 0 :this.trackingNumber.hashCode()));
        result = ((result* 31)+((this.items == null)? 0 :this.items.hashCode()));
        result = ((result* 31)+((this.version == null)? 0 :this.version.hashCode()));
        result = ((result* 31)+((this.status == null)? 0 :this.status.hashCode()));
        return result;
    }

    @Override
    public boolean equals(Object other) {
        if (other == this) {
            return true;
        }
        if ((other instanceof OrderCancelled) == false) {
            return false;
        }
        OrderCancelled rhs = ((OrderCancelled) other);
        return (((((((((((this.totalAmount == rhs.totalAmount)||((this.totalAmount!= null)&&this.totalAmount.equals(rhs.totalAmount)))&&((this.orderNumber == rhs.orderNumber)||((this.orderNumber!= null)&&this.orderNumber.equals(rhs.orderNumber))))&&((this.paymentReference == rhs.paymentReference)||((this.paymentReference!= null)&&this.paymentReference.equals(rhs.paymentReference))))&&((this.currency == rhs.currency)||((this.currency!= null)&&this.currency.equals(rhs.currency))))&&((this.id == rhs.id)||((this.id!= null)&&this.id.equals(rhs.id))))&&((this.additionalProperties == rhs.additionalProperties)||((this.additionalProperties!= null)&&this.additionalProperties.equals(rhs.additionalProperties))))&&((this.trackingNumber == rhs.trackingNumber)||((this.trackingNumber!= null)&&this.trackingNumber.equals(rhs.trackingNumber))))&&((this.items == rhs.items)||((this.items!= null)&&this.items.equals(rhs.items))))&&((this.version == rhs.version)||((this.version!= null)&&this.version.equals(rhs.version))))&&((this.status == rhs.status)||((this.status!= null)&&this.status.equals(rhs.status))));
    }

}
