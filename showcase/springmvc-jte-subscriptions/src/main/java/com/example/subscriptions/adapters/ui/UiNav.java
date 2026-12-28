package com.example.subscriptions.adapters.ui;

import java.util.List;
import org.springframework.stereotype.Component;

/** Links of the menu to the pages of the {@code @ui} services of this model. */
@Component
public class UiNav implements NavSection {

    @Override
    public List<Link> links() {
        return List.of(
                new Link("Subscriptions", "/subscriptions"));
    }
}
