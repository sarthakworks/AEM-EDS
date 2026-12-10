# AEM as a Cloud Service configuration (config pipeline)

`cdn.yaml` is **generated** from [`../edge/routes.json`](../edge/routes.json) and
[`../edge/cdn.base.yaml`](../edge/cdn.base.yaml): run `npm run generate` in `edge/`, never edit it by hand.

It contains the traffic filter and WAF rules (from `cdn.base.yaml`) plus the hybrid routing: origin
selectors that send the EDS routes to `main--wknd-eds--sarthakworks.aem.live`, cross-owner and legacy
redirects, and the `x-edge-origin` debug header. Deploy it with a Cloud Manager config pipeline; see
[../docs/deployment.md](../docs/deployment.md) and the Adobe documentation on
[configuring traffic at the CDN](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/implementing/content-delivery/cdn-configuring-traffic).
