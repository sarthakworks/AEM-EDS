/*
 *  Copyright 2026 Adobe Systems Incorporated
 *
 *  Licensed under the Apache License, Version 2.0 (the "License");
 *  you may not use this file except in compliance with the License.
 *  You may obtain a copy of the License at
 *
 *      http://www.apache.org/licenses/LICENSE-2.0
 *
 *  Unless required by applicable law or agreed to in writing, software
 *  distributed under the License is distributed on an "AS IS" BASIS,
 *  WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 *  See the License for the specific language governing permissions and
 *  limitations under the License.
 */
package com.adobe.aem.guides.wknd.core.servlets;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.Map;

import javax.jcr.RepositoryException;
import javax.jcr.Value;
import javax.servlet.Servlet;
import javax.servlet.http.HttpServletResponse;

import org.apache.commons.lang3.StringUtils;
import org.apache.jackrabbit.api.security.user.Authorizable;
import org.apache.jackrabbit.api.security.user.Group;
import org.apache.jackrabbit.api.security.user.UserManager;
import org.apache.sling.api.SlingHttpServletRequest;
import org.apache.sling.api.SlingHttpServletResponse;
import org.apache.sling.api.resource.ResourceResolver;
import org.apache.sling.api.servlets.HttpConstants;
import org.apache.sling.api.servlets.SlingSafeMethodsServlet;
import org.apache.sling.servlets.annotations.SlingServletResourceTypes;
import org.osgi.service.component.annotations.Component;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import com.fasterxml.jackson.core.JsonFactory;
import com.fasterxml.jackson.core.JsonGenerator;

/**
 * Session status for the private region of otherwise shared, cacheable pages (EDS and AEM).
 * <p>
 * Public URL {@code /account.session.json}; Dispatcher maps it onto the content resource of the
 * account page ({@code account/jcr:content.session.json}), whose resource type binds this servlet. The response is user-specific, so it is marked
 * {@code private, no-store} and is never stored by Dispatcher or the CDN. It exposes only what a
 * greeting needs (no user id, e-mail or group list). Callers render a neutral fallback on failure.
 */
@Component(service = Servlet.class)
@SlingServletResourceTypes(
        resourceTypes = AccountSessionServlet.RESOURCE_TYPE,
        selectors = AccountSessionServlet.SELECTOR,
        extensions = "json",
        methods = HttpConstants.METHOD_GET)
public class AccountSessionServlet extends SlingSafeMethodsServlet {

    static final String RESOURCE_TYPE = "wknd/components/account-page";
    static final String SELECTOR = "session";
    static final String MEMBER_GROUP = "wkndmembers";

    private static final long serialVersionUID = 1L;
    private static final Logger LOG = LoggerFactory.getLogger(AccountSessionServlet.class);
    // streaming jackson-core only: a four-field object does not need databind
    private static final JsonFactory JSON = new JsonFactory();
    private static final String ANONYMOUS = "anonymous";

    @Override
    protected void doGet(final SlingHttpServletRequest request, final SlingHttpServletResponse response)
            throws IOException {
        response.setHeader("Cache-Control", "private, no-store");
        // tells Dispatcher not to cache, independent of its cache rules
        response.setHeader("Dispatcher", "no-cache");
        try {
            final Map<String, Object> session = describe(request.getResourceResolver());
            response.setContentType("application/json");
            response.setCharacterEncoding(StandardCharsets.UTF_8.name());
            write(session, JSON.createGenerator(response.getWriter()));
        } catch (RepositoryException e) {
            LOG.error("Could not resolve the session of the current user", e);
            response.sendError(HttpServletResponse.SC_INTERNAL_SERVER_ERROR);
        }
    }

    private static Map<String, Object> describe(final ResourceResolver resolver) throws RepositoryException {
        final Map<String, Object> session = new LinkedHashMap<>();
        final String userId = resolver.getUserID();
        final UserManager userManager = resolver.adaptTo(UserManager.class);
        final Authorizable user = userId == null || ANONYMOUS.equals(userId) || userManager == null
                ? null
                : userManager.getAuthorizable(userId);

        if (user == null || user.isGroup()) {
            session.put("authenticated", false);
            return session;
        }

        final String givenName = StringUtils.trimToNull(property(user, "profile/givenName"));
        final String familyName = StringUtils.trimToNull(property(user, "profile/familyName"));
        session.put("authenticated", true);
        session.put("givenName", givenName);
        session.put("displayName", StringUtils.trimToNull(
                StringUtils.defaultString(givenName) + " " + StringUtils.defaultString(familyName)));
        session.put("member", isMember(user));
        return session;
    }

    private static void write(final Map<String, Object> session, final JsonGenerator json) throws IOException {
        json.writeStartObject();
        for (final Map.Entry<String, Object> field : session.entrySet()) {
            if (field.getValue() instanceof Boolean) {
                json.writeBooleanField(field.getKey(), (Boolean) field.getValue());
            } else if (field.getValue() == null) {
                json.writeNullField(field.getKey());
            } else {
                json.writeStringField(field.getKey(), field.getValue().toString());
            }
        }
        json.writeEndObject();
        json.flush();
    }

    private static String property(final Authorizable user, final String relPath) throws RepositoryException {
        final Value[] values = user.getProperty(relPath);
        return values != null && values.length > 0 ? values[0].getString() : null;
    }

    private static boolean isMember(final Authorizable user) throws RepositoryException {
        final Iterator<Group> groups = user.memberOf();
        while (groups.hasNext()) {
            if (MEMBER_GROUP.equals(groups.next().getID())) {
                return true;
            }
        }
        return false;
    }
}
