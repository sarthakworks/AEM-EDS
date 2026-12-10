import jQuery from "jquery";

jQuery(function($) {
    "use strict";

    // Add error indicator style to the Sign In form
    (function() {
        const form = $('#wknd-sign-in-form');
        if(form) {
            const urlParams = new URLSearchParams(window.location.search);
            if(urlParams && urlParams.has('j_reason') && urlParams.get('j_reason') == 'invalid_login') {
                form.find('[name=j_username],[name=j_password]').addClass('cmp-form-text__text--error');
            }
        }
    })();

    
    /* Add redirect to current page on the login  */
    $('body').on('wknd-modal-show', function() {
        const slingRedirectInput = $('#wknd-sign-in-form input[name="sling.auth.redirect"]');
        if(slingRedirectInput) {
            slingRedirectInput.val(window.location.pathname);
        }
    });

    /* On a login page (e.g. /account.html?resource=...), return to the protected page after sign-in */
    (function() {
        const resource = new URLSearchParams(window.location.search).get('resource');
        if (resource && resource.startsWith('/') && !resource.startsWith('//')) {
            $('#wknd-sign-in-form input[name="sling.auth.redirect"]').val(resource);
        }
    })();

    /* Local development only: prefill the sample member account (ui.content.sample) on localhost */
    (function() {
        const username = $('#wknd-sign-in-form input[name="j_username"]');
        const password = $('#wknd-sign-in-form input[name="j_password"]');
        if (!username.length || !password.length) {
            return;
        }
        if (!username.val()) {
            username.val('asmith');
        }
        if (!password.val()) {
            password.val('asmith');
        }
    })();

});
