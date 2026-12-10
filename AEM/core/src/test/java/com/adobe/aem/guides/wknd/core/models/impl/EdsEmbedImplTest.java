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
package com.adobe.aem.guides.wknd.core.models.impl;

import static org.junit.jupiter.api.Assertions.assertEquals;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;

import com.adobe.aem.guides.wknd.core.models.EdsEmbed;
import com.adobe.aem.guides.wknd.core.services.EdgeDeliveryOrigin;

import io.wcm.testing.mock.aem.junit5.AemContext;
import io.wcm.testing.mock.aem.junit5.AemContextExtension;

@ExtendWith(AemContextExtension.class)
class EdsEmbedImplTest {

    private final AemContext context = new AemContext();
    private int resources;

    private EdsEmbed embed(String origin, Object... properties) {
        context.registerService(EdgeDeliveryOrigin.class, () -> origin);
        context.addModelsForClasses(EdsEmbedImpl.class);
        Object[] props = new Object[properties.length + 2];
        props[0] = "sling:resourceType";
        props[1] = EdsEmbedImpl.RESOURCE_TYPE;
        System.arraycopy(properties, 0, props, 2, properties.length);
        context.currentResource(context.create().resource("/content/page/jcr:content/embed" + resources++, props));
        return context.request().adaptTo(EdsEmbed.class);
    }

    @Test
    void defaultsToSameDomainHeader() {
        EdsEmbed embed = embed("");

        assertEquals("header", embed.getType());
        assertEquals("/nav", embed.getUrl());
        assertEquals("/scripts/aem-embed.js", embed.getScriptUrl());
    }

    @Test
    void footerFromConfiguredOrigin() {
        EdsEmbed embed = embed("https://main--wknd-eds--sarthakworks.aem.page",
                "embedType", "footer", "embedPath", "/fragments/footer-campaign");

        assertEquals("footer", embed.getType());
        assertEquals("https://main--wknd-eds--sarthakworks.aem.page/fragments/footer-campaign", embed.getUrl());
        assertEquals("https://main--wknd-eds--sarthakworks.aem.page/scripts/aem-embed.js", embed.getScriptUrl());
    }

    @Test
    void ignoresPathsThatAreNotRootRelativeEdsPages() {
        assertEquals("/nav", embed("", "embedPath", "//evil.example/nav").getUrl());
        assertEquals("/footer", embed("", "embedType", "footer", "embedPath", "javascript:alert(1)").getUrl());
    }
}
