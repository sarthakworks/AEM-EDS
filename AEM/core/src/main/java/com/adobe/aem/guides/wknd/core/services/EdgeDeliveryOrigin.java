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
package com.adobe.aem.guides.wknd.core.services;

/**
 * Where AEM-rendered pages load Edge Delivery Services code and fragments from.
 */
public interface EdgeDeliveryOrigin {

    /**
     * @return an empty string when EDS shares the domain with AEM Publish behind the CDN (the
     *         production case), otherwise an origin such as {@code https://main--site--org.aem.page}
     *         (for example on AEM Author, where no CDN routes EDS paths)
     */
    String getOrigin();
}
