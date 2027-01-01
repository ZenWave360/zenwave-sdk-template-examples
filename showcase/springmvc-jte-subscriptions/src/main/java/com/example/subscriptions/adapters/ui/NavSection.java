package com.example.subscriptions.adapters.ui;

import java.util.List;

/** Links of the menu. A bean per ZDL (module); add your own beans for hand-written pages, {@code @Order} sorts them. */
public interface NavSection {

    List<Link> links();

    /** {@code path} may have variables ({@code /{tenant}/orders}): the link shows only in requests that have them. */
    record Link(String label, String path) {}
}
