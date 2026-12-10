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

import java.util.regex.Pattern;

import javax.annotation.PostConstruct;

import org.apache.sling.api.SlingHttpServletRequest;
import org.apache.sling.models.annotations.DefaultInjectionStrategy;
import org.apache.sling.models.annotations.Model;
import org.apache.sling.models.annotations.injectorspecific.OSGiService;
import org.apache.sling.models.annotations.injectorspecific.ValueMapValue;

import com.adobe.aem.guides.wknd.core.models.EdsEmbed;
import com.adobe.aem.guides.wknd.core.services.EdgeDeliveryOrigin;

@Model(
        adaptables = SlingHttpServletRequest.class,
        adapters = EdsEmbed.class,
        resourceType = EdsEmbedImpl.RESOURCE_TYPE,
        defaultInjectionStrategy = DefaultInjectionStrategy.OPTIONAL
)
public class EdsEmbedImpl implements EdsEmbed {

    static final String RESOURCE_TYPE = "wknd/components/eds-embed";

    private static final String FOOTER = "footer";
    private static final String HEADER = "header";
    /** Root-relative EDS page paths only, e.g. /nav or /fragments/footer-de. */
    private static final Pattern EDS_PATH = Pattern.compile("^(/[a-z0-9]+(-[a-z0-9]+)*)+$");

    @ValueMapValue
    private String embedType;

    @ValueMapValue
    private String embedPath;

    @OSGiService
    private EdgeDeliveryOrigin edgeDeliveryOrigin;

    private String type;
    private String url;
    private String scriptUrl;

    @PostConstruct
    protected void init() {
        type = FOOTER.equals(embedType) ? FOOTER : HEADER;
        final String path = embedPath != null && EDS_PATH.matcher(embedPath).matches()
                ? embedPath
                : (FOOTER.equals(type) ? "/footer" : "/nav");
        final String origin = edgeDeliveryOrigin != null ? edgeDeliveryOrigin.getOrigin() : "";
        url = origin + path;
        scriptUrl = origin + "/scripts/aem-embed.js";
    }

    @Override
    public String getType() {
        return type;
    }

    @Override
    public String getUrl() {
        return url;
    }

    @Override
    public String getScriptUrl() {
        return scriptUrl;
    }
}
