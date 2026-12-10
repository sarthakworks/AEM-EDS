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
package com.adobe.aem.guides.wknd.core.services.impl;

import java.util.regex.Pattern;

import org.apache.commons.lang3.StringUtils;
import org.osgi.service.component.annotations.Activate;
import org.osgi.service.component.annotations.Component;
import org.osgi.service.component.annotations.Modified;
import org.osgi.service.metatype.annotations.AttributeDefinition;
import org.osgi.service.metatype.annotations.Designate;
import org.osgi.service.metatype.annotations.ObjectClassDefinition;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import com.adobe.aem.guides.wknd.core.services.EdgeDeliveryOrigin;

@Component(service = EdgeDeliveryOrigin.class)
@Designate(ocd = EdgeDeliveryOriginImpl.Config.class)
public class EdgeDeliveryOriginImpl implements EdgeDeliveryOrigin {

    @ObjectClassDefinition(
            name = "WKND - Edge Delivery Services origin",
            description = "Origin of the EDS site whose header, footer and code AEM pages embed.")
    public @interface Config {

        @AttributeDefinition(
                name = "Origin",
                description = "Leave empty when the CDN serves EDS on the same domain (AEM Publish). "
                        + "Otherwise an https origin, e.g. https://main--wknd-eds--sarthakworks.aem.page (AEM Author).")
        String origin() default "";
    }

    private static final Logger LOG = LoggerFactory.getLogger(EdgeDeliveryOriginImpl.class);
    private static final Pattern ORIGIN = Pattern.compile("^(https://[a-z0-9.-]+|http://localhost)(:\\d{1,5})?$");

    private String origin = "";

    @Activate
    @Modified
    protected void activate(final Config config) {
        origin = normalize(config.origin());
    }

    @Override
    public String getOrigin() {
        return origin;
    }

    static String normalize(final String value) {
        final String candidate = StringUtils.removeEnd(StringUtils.trimToEmpty(value), "/");
        if (candidate.isEmpty() || ORIGIN.matcher(candidate).matches()) {
            return candidate;
        }
        LOG.warn("Ignoring invalid Edge Delivery Services origin '{}'; falling back to the same domain", candidate);
        return "";
    }
}
