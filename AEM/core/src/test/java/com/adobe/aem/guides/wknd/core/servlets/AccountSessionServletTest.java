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

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.util.Collections;

import javax.jcr.RepositoryException;
import javax.jcr.Value;

import org.apache.jackrabbit.api.security.user.Group;
import org.apache.jackrabbit.api.security.user.User;
import org.apache.jackrabbit.api.security.user.UserManager;
import org.apache.sling.api.SlingHttpServletRequest;
import org.apache.sling.api.resource.ResourceResolver;
import org.apache.sling.servlethelpers.MockSlingHttpServletResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class AccountSessionServletTest {

    private final AccountSessionServlet servlet = new AccountSessionServlet();
    private final SlingHttpServletRequest request = mock(SlingHttpServletRequest.class);
    private final ResourceResolver resolver = mock(ResourceResolver.class);
    private final UserManager userManager = mock(UserManager.class);
    private MockSlingHttpServletResponse response;

    @BeforeEach
    void setUp() {
        response = new MockSlingHttpServletResponse();
        when(request.getResourceResolver()).thenReturn(resolver);
        when(resolver.adaptTo(UserManager.class)).thenReturn(userManager);
    }

    @Test
    void anonymousVisitorGetsNeutralUncacheableResponse() throws Exception {
        when(resolver.getUserID()).thenReturn("anonymous");

        servlet.doGet(request, response);

        assertEquals("{\"authenticated\":false}", response.getOutputAsString());
        assertEquals("private, no-store", response.getHeader("Cache-Control"));
        assertEquals("no-cache", response.getHeader("Dispatcher"));
    }

    @Test
    void signedInMemberGetsOnlyGreetingData() throws Exception {
        signIn("asmith", "Alison", "Smith", "wkndmembers");

        servlet.doGet(request, response);

        assertEquals("{\"authenticated\":true,\"givenName\":\"Alison\",\"displayName\":\"Alison Smith\",\"member\":true}",
                response.getOutputAsString());
        assertEquals("private, no-store", response.getHeader("Cache-Control"));
    }

    @Test
    void signedInUserWithoutProfileIsNotAMember() throws Exception {
        signIn("jdoe", null, null, "contributor");

        servlet.doGet(request, response);

        assertEquals("{\"authenticated\":true,\"givenName\":null,\"displayName\":null,\"member\":false}",
                response.getOutputAsString());
    }

    private void signIn(String id, String givenName, String familyName, String groupId) throws RepositoryException {
        User user = mock(User.class);
        Group group = mock(Group.class);
        when(group.getID()).thenReturn(groupId);
        when(user.memberOf()).thenReturn(Collections.singletonList(group).iterator());
        Value[] givenNames = values(givenName);
        Value[] familyNames = values(familyName);
        when(user.getProperty("profile/givenName")).thenReturn(givenNames);
        when(user.getProperty("profile/familyName")).thenReturn(familyNames);
        when(resolver.getUserID()).thenReturn(id);
        when(userManager.getAuthorizable(id)).thenReturn(user);
    }

    private static Value[] values(String value) throws RepositoryException {
        if (value == null) {
            return null;
        }
        Value jcrValue = mock(Value.class);
        when(jcrValue.getString()).thenReturn(value);
        return new Value[] { jcrValue };
    }
}
