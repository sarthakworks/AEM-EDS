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
package com.adobe.aem.guides.wknd.core.models;

/**
 * A region of an AEM page (global header or footer) that is owned and served by Edge Delivery
 * Services and rendered through the {@code <aem-embed>} web component.
 */
public interface EdsEmbed {

    /**
     * @return {@code header} or {@code footer}
     */
    String getType();

    /**
     * @return URL of the EDS fragment without extension (for example {@code /nav}), prefixed with the
     *         EDS origin when EDS is not served from the same domain
     */
    String getUrl();

    /**
     * @return URL of the {@code aem-embed.js} module on the EDS code bus
     */
    String getScriptUrl();
}
