# Changelog

## [1.13.1](https://github.com/sirtheta/CustomerManagement/compare/customer-management-v1.13.0...customer-management-v1.13.1) (2027-01-02)


### Bug Fixes

* **invoices:** wrap card action buttons on narrow screens ([#272](https://github.com/sirtheta/CustomerManagement/issues/272)) ([9e93eeb](https://github.com/sirtheta/CustomerManagement/commit/9e93eebd7d217cabf051c2e82669680e01ee5308))

## [1.13.0](https://github.com/sirtheta/CustomerManagement/compare/customer-management-v1.12.0...customer-management-v1.13.0) (2027-01-01)


### Features

* **units:** add kilowatt hour and show unit prices in full ([#261](https://github.com/sirtheta/CustomerManagement/issues/261)) ([e034ae0](https://github.com/sirtheta/CustomerManagement/commit/e034ae0f86d49e4f438497f3484d09cc7afa5d11))


### Bug Fixes

* **deps:** update nodemailer to 11 and refresh dependencies ([#264](https://github.com/sirtheta/CustomerManagement/issues/264)) ([39442f8](https://github.com/sirtheta/CustomerManagement/commit/39442f81ddf89a34b8d9c303cf6076942f72149c))

## [1.12.0](https://github.com/sirtheta/CustomerManagement/compare/customer-management-v1.11.1...customer-management-v1.12.0) (2026-12-06)


### Features

* **invoices:** omit QR slip on fully paid invoices ([#237](https://github.com/sirtheta/CustomerManagement/issues/237)) ([aa4c3e6](https://github.com/sirtheta/CustomerManagement/commit/aa4c3e6e163381a8092ace426fa6339014125bcf))


### Bug Fixes

* **invoices:** keep QR slip on invoices paid after sending ([#241](https://github.com/sirtheta/CustomerManagement/issues/241)) ([8492809](https://github.com/sirtheta/CustomerManagement/commit/84928097b3132125b1f466010b15b105a0664fba))
* text for setup step ([dbf9d77](https://github.com/sirtheta/CustomerManagement/commit/dbf9d7767c6c1247d7c7729a47f6cf23e88fbd78))

## [1.11.1](https://github.com/sirtheta/CustomerManagement/compare/customer-management-v1.11.0...customer-management-v1.11.1) (2026-11-19)


### Bug Fixes

* **auth:** log client IP and throttle logins per IP ([#228](https://github.com/sirtheta/CustomerManagement/issues/228)) ([331dd4c](https://github.com/sirtheta/CustomerManagement/commit/331dd4cf583df103e1cb0c2447bea54e38220a3b))
* **auth:** renew session cookie while the app is in use ([#230](https://github.com/sirtheta/CustomerManagement/issues/230)) ([314436e](https://github.com/sirtheta/CustomerManagement/commit/314436eecc17146b0e427dfcdb3061caf63411ac))

## [1.11.0](https://github.com/sirtheta/CustomerManagement/compare/customer-management-v1.10.7...customer-management-v1.11.0) (2026-11-17)


### Features

* **invoices:** add topic field for invoices and quotes ([#226](https://github.com/sirtheta/CustomerManagement/issues/226)) ([f9f6208](https://github.com/sirtheta/CustomerManagement/commit/f9f6208e594c0ed762239eb43a7b3c6a5df0aab8))

## [1.10.7](https://github.com/sirtheta/CustomerManagement/compare/customer-management-v1.10.6...customer-management-v1.10.7) (2026-11-16)


### Bug Fixes

* **ui:** make whole mobile list cards tappable ([#224](https://github.com/sirtheta/CustomerManagement/issues/224)) ([bf1b883](https://github.com/sirtheta/CustomerManagement/commit/bf1b8830df83dc72b0b98be83866aa1048fa79fa))

## [1.10.6](https://github.com/sirtheta/CustomerManagement/compare/customer-management-v1.10.5...customer-management-v1.10.6) (2026-11-15)


### Bug Fixes

* **search:** clear header search field after picking a result ([#220](https://github.com/sirtheta/CustomerManagement/issues/220)) ([459855c](https://github.com/sirtheta/CustomerManagement/commit/459855cbee7e4eba0e587a2ed64e5b543f2f0b1e))

## [1.10.5](https://github.com/sirtheta/CustomerManagement/compare/customer-management-v1.10.4...customer-management-v1.10.5) (2026-11-10)


### Bug Fixes

* **auth:** close the security-audit findings (sessions, TOTP, reset links, env, CSV, SMTP) ([#218](https://github.com/sirtheta/CustomerManagement/issues/218)) ([5cf2471](https://github.com/sirtheta/CustomerManagement/commit/5cf24712382893b94052fd336e697a6e9b67a9e2))

## [1.10.4](https://github.com/sirtheta/CustomerManagement/compare/customer-management-v1.10.3...customer-management-v1.10.4) (2026-11-09)


### Bug Fixes

* **documents:** compress uploaded PDFs and images ([#215](https://github.com/sirtheta/CustomerManagement/issues/215)) ([45d497d](https://github.com/sirtheta/CustomerManagement/commit/45d497df3a6636efe8a0b44d164eea8f6e3aaac8))

## [1.10.3](https://github.com/sirtheta/CustomerManagement/compare/customer-management-v1.10.2...customer-management-v1.10.3) (2026-11-04)


### Bug Fixes

* **accounting:** show payments card at full width ([#205](https://github.com/sirtheta/CustomerManagement/issues/205)) ([269743e](https://github.com/sirtheta/CustomerManagement/commit/269743e3e2a86d35b009588dfb5bf38751bfaf52))

## [1.10.2](https://github.com/sirtheta/CustomerManagement/compare/customer-management-v1.10.1...customer-management-v1.10.2) (2026-11-02)


### Bug Fixes

* **accounting:** make the income statement usable on phones ([#203](https://github.com/sirtheta/CustomerManagement/issues/203)) ([fd5c915](https://github.com/sirtheta/CustomerManagement/commit/fd5c915762a30052e669e0eec9b35f5deba5fed8))
* **invoices:** keep the approval page origin off credit notes and delete redirects ([#202](https://github.com/sirtheta/CustomerManagement/issues/202)) ([0b19b8a](https://github.com/sirtheta/CustomerManagement/commit/0b19b8a979f00678cabdfb26e6f4a6e1f09ed487))

## [1.10.1](https://github.com/sirtheta/CustomerManagement/compare/customer-management-v1.10.0...customer-management-v1.10.1) (2026-11-02)


### Bug Fixes

* **invoices:** return to the page a document was opened from ([#199](https://github.com/sirtheta/CustomerManagement/issues/199)) ([c9180b0](https://github.com/sirtheta/CustomerManagement/commit/c9180b093b7cba8de077fa4a71caa3d5c1740a93))
* **subscriptions:** allow viewing the PDF before sending a subscription invoice ([#201](https://github.com/sirtheta/CustomerManagement/issues/201)) ([565382b](https://github.com/sirtheta/CustomerManagement/commit/565382bc0b589519aad415b3338a4cdccd7b3928))

## [1.10.0](https://github.com/sirtheta/CustomerManagement/compare/customer-management-v1.9.3...customer-management-v1.10.0) (2026-10-30)


### Features

* **customers:** letter salutation per customer ([#191](https://github.com/sirtheta/CustomerManagement/issues/191)) ([3468f35](https://github.com/sirtheta/CustomerManagement/commit/3468f358ae9b73043bd5e5feef247526911c80be))
* **settings:** check optional company data and tie the QR holder name to it ([#193](https://github.com/sirtheta/CustomerManagement/issues/193)) ([9e0b8f9](https://github.com/sirtheta/CustomerManagement/commit/9e0b8f99be539c646b6a03201ab1e45732f21a2a))
* **settings:** link version to its changelog ([df3e448](https://github.com/sirtheta/CustomerManagement/commit/df3e448a96a0fdcd875e235da70285c341b98431))

## [1.9.3](https://github.com/sirtheta/CustomerManagement/compare/customer-management-v1.9.2...customer-management-v1.9.3) (2026-10-29)


### Bug Fixes

* **users:** protect the own admin account from delete, deactivate and demote ([#189](https://github.com/sirtheta/CustomerManagement/issues/189)) ([7e2dc9a](https://github.com/sirtheta/CustomerManagement/commit/7e2dc9ab8ca95073df4e33fc71d637e25d323af4))

## [1.9.2](https://github.com/sirtheta/CustomerManagement/compare/customer-management-v1.9.1...customer-management-v1.9.2) (2026-10-28)


### Bug Fixes

* address re-review findings (gating, audit, phone cards, consistency) ([#188](https://github.com/sirtheta/CustomerManagement/issues/188)) ([de3d0d9](https://github.com/sirtheta/CustomerManagement/commit/de3d0d961091398d29952df325b7dcae7624c073))
* role gating, service audit and remaining UI inconsistencies (B1–B18) ([#186](https://github.com/sirtheta/CustomerManagement/issues/186)) ([bf7b85e](https://github.com/sirtheta/CustomerManagement/commit/bf7b85e00852ef3938e2a7b51ce1c2f2cd75c0b1))
* **settings:** add the same back link to all settings subpages ([#184](https://github.com/sirtheta/CustomerManagement/issues/184)) ([f89e738](https://github.com/sirtheta/CustomerManagement/commit/f89e73874ea5bf40dbfc4a0492d644135bd08e10))
* **ui:** show cards instead of sideways-scrolling tables on phones ([#182](https://github.com/sirtheta/CustomerManagement/issues/182)) ([237914e](https://github.com/sirtheta/CustomerManagement/commit/237914ee8884d78a60b0b1a085689b18adb8f32e))
* **ui:** unify back links, titles, tables, empty states and delete feedback ([#185](https://github.com/sirtheta/CustomerManagement/issues/185)) ([945212a](https://github.com/sirtheta/CustomerManagement/commit/945212acb3dee5a3ea7dfac7923a68656b09728a))
* use formatDate on the subscriptions page and return to the archive after deleting ([#187](https://github.com/sirtheta/CustomerManagement/issues/187)) ([172ee79](https://github.com/sirtheta/CustomerManagement/commit/172ee79cd299955e83d2a937e5b15ea27b3e1f72))

## [1.9.1](https://github.com/sirtheta/CustomerManagement/compare/customer-management-v1.9.0...customer-management-v1.9.1) (2026-10-24)


### Bug Fixes

* **deps:** upgrade Next.js to 16.4.3 for October 2026 security fixes ([#176](https://github.com/sirtheta/CustomerManagement/issues/176)) ([9c95f99](https://github.com/sirtheta/CustomerManagement/commit/9c95f991452bbb4c27eb99243d8e95ce9023d191))

## [1.9.0](https://github.com/sirtheta/CustomerManagement/compare/customer-management-v1.8.4...customer-management-v1.9.0) (2026-10-23)


### Features

* **invoices:** selectable sender profile with its own logo per document ([#174](https://github.com/sirtheta/CustomerManagement/issues/174)) ([4464002](https://github.com/sirtheta/CustomerManagement/commit/44640024e8e0cd39369fb11a4592dea3e29f1ec2))
* **invoices:** warn about missing IBAN, SMTP and zero prices before sending and explain the lock ([eb75288](https://github.com/sirtheta/CustomerManagement/commit/eb752886a3dae66b0e1806b3b06d34e16b9b009f))
* **pdf:** place recipient address for window envelopes ([#175](https://github.com/sirtheta/CustomerManagement/issues/175)) ([6ca5ac6](https://github.com/sirtheta/CustomerManagement/commit/6ca5ac63dd0aa99c992b90fe481ed72328b63993))
* **quotes:** configurable closing text above the salutation ([#173](https://github.com/sirtheta/CustomerManagement/issues/173)) ([a71c2a2](https://github.com/sirtheta/CustomerManagement/commit/a71c2a2eb663e93c7899c4d3b4188d63eddf514d))
* **quotes:** link invoices to their quote and ask before converting a quote twice ([da29d08](https://github.com/sirtheta/CustomerManagement/commit/da29d08cc402f151823bea8c9fe0c74850b2182a))
* **ui:** empty states with create buttons for services and quotes, open button in customer list ([adc2dc9](https://github.com/sirtheta/CustomerManagement/commit/adc2dc933b534cb6bb55aab9efd060b558f3798b))
* **ui:** toast after creating a customer or saving a service ([68c24f5](https://github.com/sirtheta/CustomerManagement/commit/68c24f593f22e898a8b676575f93a7e47abecd27))


### Bug Fixes

* address review findings (SMTP message wording, convert race, stale IBAN error, noisy item warnings) ([69a7918](https://github.com/sirtheta/CustomerManagement/commit/69a7918ef228e5debfcf9c00b67f5b40fe5c645c))
* **documents:** reject positions without a name with a clear message ([a439409](https://github.com/sirtheta/CustomerManagement/commit/a439409ad0d0dc95827309d3407f42d2668037fe))
* **forms:** accept comma in service price and expense amount instead of dropping it ([92de112](https://github.com/sirtheta/CustomerManagement/commit/92de1128851398411210e4069e9be2ccc6ba4314))
* **invoices:** show subtotal, document discount and total in the items editor ([8288b98](https://github.com/sirtheta/CustomerManagement/commit/8288b985e886de2c0ffce8d675f67d93f08d285a))
* **reminders:** level-specific send button and clearer reminder wording ([3006334](https://github.com/sirtheta/CustomerManagement/commit/30063344126370652eb34a42432192a44246803e))
* resolve blocker, high and medium findings of the first-time-user UX review ([#170](https://github.com/sirtheta/CustomerManagement/issues/170)) ([e297736](https://github.com/sirtheta/CustomerManagement/commit/e2977368eff63a92c7db1cca5ab35d859a0ecb99))
* **send:** check SMTP before a document number is assigned ([dfbaebf](https://github.com/sirtheta/CustomerManagement/commit/dfbaebf36c4007f6d60dd399d9813a4c27959d9f))
* **settings:** keep entered company data when saving fails and show the IBAN error at the field ([092158a](https://github.com/sirtheta/CustomerManagement/commit/092158ab3c2cfb31671f752e39780794539139fd))
* **settings:** number format examples, clearer reminder period label and VAT note ([566b1df](https://github.com/sirtheta/CustomerManagement/commit/566b1dfa7e81448c275e8556d610f15c5cd009c9))
* **time:** lift toasts above the phone tab bar and word material days as delivery days ([29f9e78](https://github.com/sirtheta/CustomerManagement/commit/29f9e781d3c6128177ae6043c76f92da4de69d30))
* **ui:** Enter records a payment, keep the logo fixed in the header, show drafts on the dashboard, drop duplicate category badge ([0174e78](https://github.com/sirtheta/CustomerManagement/commit/0174e78b8c587efe2424ce6acac970818e2c1521))
* **ui:** mobile cards for lists, German wording, category hint, customer header actions ([7954647](https://github.com/sirtheta/CustomerManagement/commit/7954647f65d60b9c4b8dcd93d87fb00d73ce935a))
* **ui:** one name for the subscription approval page ([8335065](https://github.com/sirtheta/CustomerManagement/commit/83350658ae5f608ef73c3aa264e8057938748c82))
* **ui:** resolve low-severity findings of the first-time-user UX review ([#172](https://github.com/sirtheta/CustomerManagement/issues/172)) ([564790e](https://github.com/sirtheta/CustomerManagement/commit/564790e9832d7cbf8c4cc7b20fc890bf0b154e58))

## [1.8.4](https://github.com/sirtheta/CustomerManagement/compare/customer-management-v1.8.3...customer-management-v1.8.4) (2026-10-21)


### Bug Fixes

* **categories:** allow deleting unused categories ([#165](https://github.com/sirtheta/CustomerManagement/issues/165)) ([6417102](https://github.com/sirtheta/CustomerManagement/commit/64171023c7e8f526ce9fb7a49435126168864bb1))
* **units:** sort unit dropdowns by usage ([#167](https://github.com/sirtheta/CustomerManagement/issues/167)) ([97c6ff0](https://github.com/sirtheta/CustomerManagement/commit/97c6ff0f4d826877c95f90683a97be22c4709b32))
* **units:** spell out liter instead of a lone «l» ([#168](https://github.com/sirtheta/CustomerManagement/issues/168)) ([615a443](https://github.com/sirtheta/CustomerManagement/commit/615a443df03b7d20aa4b5fce55cbc504c79b90d0))

## [1.8.3](https://github.com/sirtheta/CustomerManagement/compare/customer-management-v1.8.2...customer-management-v1.8.3) (2026-10-21)


### Bug Fixes

* **services:** add time, length, area and weight units ([#164](https://github.com/sirtheta/CustomerManagement/issues/164)) ([5570b1a](https://github.com/sirtheta/CustomerManagement/commit/5570b1a2af3c4ce82c4f61d530a352ae99283d5d))
* **ui:** date picker year range, dropdown font and consistent date fields ([#162](https://github.com/sirtheta/CustomerManagement/issues/162)) ([98df67b](https://github.com/sirtheta/CustomerManagement/commit/98df67b29f4dabe030e647ded2c34f1ee4df57d6))

## [1.8.2](https://github.com/sirtheta/CustomerManagement/compare/customer-management-v1.8.1...customer-management-v1.8.2) (2026-10-21)


### Bug Fixes

* **auth:** let logged-out users reach the password reset pages ([#159](https://github.com/sirtheta/CustomerManagement/issues/159)) ([54884eb](https://github.com/sirtheta/CustomerManagement/commit/54884eb998ddd109c48dc3c18a15bd91f92e928d))

## [1.8.1](https://github.com/sirtheta/CustomerManagement/compare/customer-management-v1.8.0...customer-management-v1.8.1) (2026-10-20)


### Bug Fixes

* show send history and audit times in Swiss time ([#157](https://github.com/sirtheta/CustomerManagement/issues/157)) ([9ea1a36](https://github.com/sirtheta/CustomerManagement/commit/9ea1a36017fb0c981b61bc1ab7cce8a2e18074c8))

## [1.8.0](https://github.com/sirtheta/CustomerManagement/compare/customer-management-v1.7.1...customer-management-v1.8.0) (2026-10-12)


### Features

* **time:** mobile layout and material picker ([#146](https://github.com/sirtheta/CustomerManagement/issues/146)) ([8bb77b4](https://github.com/sirtheta/CustomerManagement/commit/8bb77b411f949c8ceedb72d2274d91779b1e6263))

## [1.7.1](https://github.com/sirtheta/CustomerManagement/compare/customer-management-v1.7.0...customer-management-v1.7.1) (2026-10-11)


### Bug Fixes

* **docs:** use the new product name in the manual, README and TOTP script ([c32e3cc](https://github.com/sirtheta/CustomerManagement/commit/c32e3cc4f1b96ac262ed29c75edb1d0b5178b02c))

## [1.7.0](https://github.com/sirtheta/CustomerManagement/compare/customer-management-v1.6.0...customer-management-v1.7.0) (2026-10-11)


### Features

* **time-tracking:** add time and material tracking module ([#142](https://github.com/sirtheta/CustomerManagement/issues/142)) ([3b9dc71](https://github.com/sirtheta/CustomerManagement/commit/3b9dc71284008e801d74bab7f8380a36f2b3e2b7))

## [1.6.0](https://github.com/sirtheta/CustomerManagement/compare/customer-management-v1.5.0...customer-management-v1.6.0) (2026-10-02)


### Features

* **accounting:** receipts, supplier and payment status for expenses (F9) ([#124](https://github.com/sirtheta/CustomerManagement/issues/124)) ([bce0ede](https://github.com/sirtheta/CustomerManagement/commit/bce0ede9483c276e23cda0deb27d802f26538833))
* **backup:** automatic nightly database backup (F4 part C) ([#117](https://github.com/sirtheta/CustomerManagement/issues/117)) ([4b1694e](https://github.com/sirtheta/CustomerManagement/commit/4b1694efcf656839311405f3e1e193c5eac0d1ae))
* **bank-import:** reopen ignored entries, pick invoices manually, clearer messages ([00ea20c](https://github.com/sirtheta/CustomerManagement/commit/00ea20c048cf7da1ef6ba9b75e284093a2d3da74))
* **customers:** add follow-up tasks and customer history (F12) ([#128](https://github.com/sirtheta/CustomerManagement/issues/128)) ([bcd9856](https://github.com/sirtheta/CustomerManagement/commit/bcd98563ca9c44bdbcee9fc7348fcafe9a2caf66))
* **customers:** extended customer model (F10) ([#129](https://github.com/sirtheta/CustomerManagement/issues/129)) ([221e720](https://github.com/sirtheta/CustomerManagement/commit/221e7201c820cfdd6d1a770ecc0e8051619af051))
* **documents:** assign document number on first send ([#114](https://github.com/sirtheta/CustomerManagement/issues/114)) ([2d3e938](https://github.com/sirtheta/CustomerManagement/commit/2d3e938404fbc97150a99e1ecd3e294ad4d7997a))
* **export:** year-end package for self-filing (F6) ([#121](https://github.com/sirtheta/CustomerManagement/issues/121)) ([5c676cd](https://github.com/sirtheta/CustomerManagement/commit/5c676cdafb9ecd14cf7f3cb1bae8405fb9f65c17))
* **import:** bank reconciliation 2.0 (F7) ([#123](https://github.com/sirtheta/CustomerManagement/issues/123)) ([343a953](https://github.com/sirtheta/CustomerManagement/commit/343a9535d6788fad7dd2e206ea46a890b1748546))
* **invoices:** lock invoices, credit notes and customer archive (F3) ([#116](https://github.com/sirtheta/CustomerManagement/issues/116)) ([e6a95e5](https://github.com/sirtheta/CustomerManagement/commit/e6a95e507476b3d95408a9bac2a3fd8b376c98ba))
* **invoices:** optionally round document totals to 5 Rappen ([#133](https://github.com/sirtheta/CustomerManagement/issues/133)) ([120d3ec](https://github.com/sirtheta/CustomerManagement/commit/120d3ecab8283bd804d0e7f04ffdd516772838c3))
* **payments:** partial payments and open items list ([#115](https://github.com/sirtheta/CustomerManagement/issues/115)) ([5f2ff0a](https://github.com/sirtheta/CustomerManagement/commit/5f2ff0a069e314b8f6a6e810f4565825b6738214))
* PDF archive and audit log hash chain (F4 parts A and B) ([#120](https://github.com/sirtheta/CustomerManagement/issues/120)) ([bdc9545](https://github.com/sirtheta/CustomerManagement/commit/bdc9545921d597ab296a9a2fa5af6878c3bf31e9))
* **reminders:** confirm status change of drafts, explain reminder availability ([aa5e824](https://github.com/sirtheta/CustomerManagement/commit/aa5e8243fe712af03bb257977b34667bd161d276))
* **reminders:** dunning notices with fees and interest (F8) ([#126](https://github.com/sirtheta/CustomerManagement/issues/126)) ([049db11](https://github.com/sirtheta/CustomerManagement/commit/049db116baaf92f46d70777eda9aa8c68d5b2458))
* **reminders:** keep reminding partially paid overdue invoices ([33b19af](https://github.com/sirtheta/CustomerManagement/commit/33b19af42b90a171da747683f303657a721c8521))
* **settings:** let admins switch optional modules off ([#131](https://github.com/sirtheta/CustomerManagement/issues/131)) ([3cd8204](https://github.com/sirtheta/CustomerManagement/commit/3cd82042a9e81cf82a34828e22b4ae5a33287a71))
* **settings:** save checkboxes on click and show a save bar for the form ([#136](https://github.com/sirtheta/CustomerManagement/issues/136)) ([fd8c444](https://github.com/sirtheta/CustomerManagement/commit/fd8c444466b8400fa0420806fe58cb41987c0c8c))
* **subscriptions:** add subscription overview with per-subscription actions ([#132](https://github.com/sirtheta/CustomerManagement/issues/132)) ([b43f795](https://github.com/sirtheta/CustomerManagement/commit/b43f7952cd4429a0bec425f605a15d56ce043dee))
* **subscriptions:** flexible subscriptions with templates and optional auto-send (F11) ([#122](https://github.com/sirtheta/CustomerManagement/issues/122)) ([61dd61e](https://github.com/sirtheta/CustomerManagement/commit/61dd61ead54c180427b01ce071cf5333bdde8cdf))
* **ux:** add missing menu entries and one clear banner per topic ([ffea71c](https://github.com/sirtheta/CustomerManagement/commit/ffea71ca4c026fdee0a02d4fcdb674686bcbf252))
* **ux:** clearer settings, subscriptions, reminders, credit notes and forms ([f60854b](https://github.com/sirtheta/CustomerManagement/commit/f60854b6230364189666923a8db2bc7d48f5a622))


### Bug Fixes

* address re-review findings in migration, startup, send checks and forms ([5305041](https://github.com/sirtheta/CustomerManagement/commit/5305041e7166ec641a3885fe4f82e9712f28707a))
* **analytics:** split income by category per payment, and fix bank import booking ([f5148b1](https://github.com/sirtheta/CustomerManagement/commit/f5148b17107777bce6c5298dbb2a606344547951))
* **archive:** silence Turbopack file-tracing warning in verifyArchived ([389e6ea](https://github.com/sirtheta/CustomerManagement/commit/389e6eaab5b7b4b12359c3d0b273dfb5f5c6cd80))
* **bank-import:** wrap on mobile, recognise spaced invoice numbers, clearer errors ([7d50eb7](https://github.com/sirtheta/CustomerManagement/commit/7d50eb794535054218e0af316262c2dff756bc18))
* close small review findings in export, import, CAMT, subscriptions, tasks and reminders ([42fdd5d](https://github.com/sirtheta/CustomerManagement/commit/42fdd5d1773842e0e9e814fc898c90146f2ce597))
* **dashboard:** prevent revenue KPI from being truncated on narrow screens ([#119](https://github.com/sirtheta/CustomerManagement/issues/119)) ([65355d9](https://github.com/sirtheta/CustomerManagement/commit/65355d9de446b67d4b607fdd16c38b8121c39bbc))
* delete items with their invoice or quote, toast pending mail sends ([0bad950](https://github.com/sirtheta/CustomerManagement/commit/0bad950709ffcfe783cef2a347d5b82e80e2fb91))
* **document-number:** detect unique collisions reported by the driver adapter ([#118](https://github.com/sirtheta/CustomerManagement/issues/118)) ([7fac6a7](https://github.com/sirtheta/CustomerManagement/commit/7fac6a70cb11b68e7610403c2e1e2a0580cfd5ba))
* **forms:** step discount percent fields by whole numbers ([#127](https://github.com/sirtheta/CustomerManagement/issues/127)) ([e417d10](https://github.com/sirtheta/CustomerManagement/commit/e417d10a4529cefd6c599bbe6894ca5252a158da))
* **invoices:** never mail an invoice or reminder twice, and book sends that already went out ([04f46a4](https://github.com/sirtheta/CustomerManagement/commit/04f46a4b31fb627f31b5a9620d74011e03aaba0b))
* number documents by the Swiss day and hide CSV export from viewers ([bb7d1e8](https://github.com/sirtheta/CustomerManagement/commit/bb7d1e8048d359ad28a974c293639ff540d5aea7))
* **payments:** mirror credit note PDF lines, count credits in overpayment check, use Swiss day for payments ([aec19c9](https://github.com/sirtheta/CustomerManagement/commit/aec19c98a7f25df05e290a468e0ccfc2b9b0c685))
* phase 1 quick fixes (IBAN check, import warnings, pending-mail audit) ([#113](https://github.com/sirtheta/CustomerManagement/issues/113)) ([a5a20c7](https://github.com/sirtheta/CustomerManagement/commit/a5a20c7a91ee18f1e3531deb8772f9eda7410c40))
* **qr-bill:** structured addresses with separate street, house number and country ([#111](https://github.com/sirtheta/CustomerManagement/issues/111)) ([85d3d8b](https://github.com/sirtheta/CustomerManagement/commit/85d3d8b5610b6cd7be336a24f2d25dc63e8b3d50))
* refuse sending canceled invoices, align credit-note rounding and guard archived customers ([30666e5](https://github.com/sirtheta/CustomerManagement/commit/30666e52230b787d1e8d54ac0367577061f21310))
* **reminders:** toast and undo for snoozing, highlight target card, ignore finished reminders in counts ([9882de2](https://github.com/sirtheta/CustomerManagement/commit/9882de22dac96397a11b0f83b05d49d0da049555))
* **security:** close access gaps and audit sensitive changes ([82b2cc5](https://github.com/sirtheta/CustomerManagement/commit/82b2cc51a50af4a8e88e73f06376a7779d36ec05))
* **startup:** ignore cleanup errors when the pre-migration snapshot fails ([54fcc81](https://github.com/sirtheta/CustomerManagement/commit/54fcc81c3d5930805c74dd0dfc6cfa268cbb3e10))
* **subscriptions:** discarding a pending subscription invoice deletes the draft ([59d0d41](https://github.com/sirtheta/CustomerManagement/commit/59d0d415bef70f5a860d0a47fca18de7911bbbfd))
* **subscriptions:** refuse sending pending invoices without items or with an invalid address ([76fcce0](https://github.com/sirtheta/CustomerManagement/commit/76fcce048b47246fe6cc72a2912e554bc8d74eb7))
* **users:** close create/edit user dialogs after a successful save ([#130](https://github.com/sirtheta/CustomerManagement/issues/130)) ([4eed8cf](https://github.com/sirtheta/CustomerManagement/commit/4eed8cf03fbeca6698b4a586fb5fbd46be1f130c))
* **ux:** close send dialog from an effect and cap the invoice picker height ([28219ed](https://github.com/sirtheta/CustomerManagement/commit/28219ed5e46888537f4edd0deddbf3df05d3440f))
* **ux:** follow up on browser check findings ([c9fa229](https://github.com/sirtheta/CustomerManagement/commit/c9fa2296f51035c8ff4e82c0f8a7371befa4368a))
* **ux:** readable nav badges, wider status dialog, hide editor actions from viewers ([49d5cca](https://github.com/sirtheta/CustomerManagement/commit/49d5ccaa7497eb625cf16dc7b94cf5facfbd6a1f))
* **ux:** show action errors, keep input after errors, hide editor actions from viewers ([06453fd](https://github.com/sirtheta/CustomerManagement/commit/06453fd573b8dc7733c4347e8a5beed9d3868024))

## [1.5.0](https://github.com/sirtheta/CustomerManagement/compare/customer-management-v1.4.2...customer-management-v1.5.0) (2026-09-21)


### Features

* **docs:** add in-app Benutzerhandbuch with screenshot pipeline ([fbef9dc](https://github.com/sirtheta/CustomerManagement/commit/fbef9dc14a76ae09488341173980ccdadc78ebff))


### Bug Fixes

* **scripts:** widen expenseRows categoryId type in manual demo seed ([660c97a](https://github.com/sirtheta/CustomerManagement/commit/660c97a762cea10f43033ed38ffdc011593751a3))

## [1.4.2](https://github.com/sirtheta/CustomerManagement/compare/customer-management-v1.4.1...customer-management-v1.4.2) (2026-09-19)


### Bug Fixes

* address remaining code-review findings (races, dedup, PDF/payment tests) ([#100](https://github.com/sirtheta/CustomerManagement/issues/100)) ([0a54650](https://github.com/sirtheta/CustomerManagement/commit/0a54650bddd9ef62ec694a0f82877880725217ab))
* address top 5 code-review findings ([#98](https://github.com/sirtheta/CustomerManagement/issues/98)) ([469355a](https://github.com/sirtheta/CustomerManagement/commit/469355a654ec6252c27d8e73caab6750865caf41))

## [1.4.1](https://github.com/sirtheta/CustomerManagement/compare/customer-management-v1.4.0...customer-management-v1.4.1) (2026-09-18)


### Bug Fixes

* **invoices:** remove pending reminder when invoice leaves Overdue ([7324a39](https://github.com/sirtheta/CustomerManagement/commit/7324a3972de7112b24e26e60a7dac7475ab0288c))
* **invoices:** show invoice number instead of ID in payment import select ([a898d00](https://github.com/sirtheta/CustomerManagement/commit/a898d007df09941a102c5463a493e947ca714708))

## [1.4.0](https://github.com/sirtheta/CustomerManagement/compare/customer-management-v1.3.1...customer-management-v1.4.0) (2026-09-18)


### Features

* **invoices:** import CAMT.053 statements and match payments to invoices ([#96](https://github.com/sirtheta/CustomerManagement/issues/96)) ([20ef86a](https://github.com/sirtheta/CustomerManagement/commit/20ef86a3e01111642e6e5939a95498f7260dd2e6))
* **settings:** add database export ([#94](https://github.com/sirtheta/CustomerManagement/issues/94)) ([187ad52](https://github.com/sirtheta/CustomerManagement/commit/187ad52ee3c6687e330c38cdc12a497d84da21ad))

## [1.3.1](https://github.com/sirtheta/CustomerManagement/compare/customer-management-v1.3.0...customer-management-v1.3.1) (2026-09-14)


### Bug Fixes

* **notifications:** stop repeat admin notify for snoozed reminders ([#92](https://github.com/sirtheta/CustomerManagement/issues/92)) ([76fa943](https://github.com/sirtheta/CustomerManagement/commit/76fa9430bddebfb293fdb87ac1df7269f83a0e0e))

## [1.3.0](https://github.com/sirtheta/CustomerManagement/compare/customer-management-v1.2.2...customer-management-v1.3.0) (2026-09-05)


### Features

* **services:** add custom items to catalog ([2ca3002](https://github.com/sirtheta/CustomerManagement/commit/2ca300242e564acd08838291763434238a19f15d))


### Bug Fixes

* **auth:** exempt /api/external/* from the login redirect ([#72](https://github.com/sirtheta/CustomerManagement/issues/72)) ([bf80c48](https://github.com/sirtheta/CustomerManagement/commit/bf80c488081c0feeceb31f5d4f37ca84565a3000))

## [1.2.2](https://github.com/sirtheta/CustomerManagement/compare/customer-management-v1.2.1...customer-management-v1.2.2) (2026-08-28)


### Bug Fixes

* log of missing totp silent ([18d1466](https://github.com/sirtheta/CustomerManagement/commit/18d14666343857ca62cd9cd22d9bed90a39d2a72))
* migration failure ([24f307b](https://github.com/sirtheta/CustomerManagement/commit/24f307b0c7db40341af6982c5b75610da694b760))
* **pdf:** apply invoice discount ([76c1c85](https://github.com/sirtheta/CustomerManagement/commit/76c1c858a1b69ca6d6665c5581614ad1d4e9d599))
* **pdf:** prevent stale browser PDFs ([377f5cd](https://github.com/sirtheta/CustomerManagement/commit/377f5cd5e09a9e80e458de08d00a00cc69ddd876))

## [1.2.1](https://github.com/sirtheta/CustomerManagement/compare/customer-management-v1.2.0...customer-management-v1.2.1) (2026-08-28)


### Bug Fixes

* **customers:** reset form state after cancel ([1f8e2e5](https://github.com/sirtheta/CustomerManagement/commit/1f8e2e503d07e23dd30ea7c53c3884cfe01461c5))
* **seed:** use test admin password ([791f389](https://github.com/sirtheta/CustomerManagement/commit/791f38991889e02b1bba8c5f012fddb615d75a0d))
* **test:** correct e2e login password and cross-platform PORT handling ([869f3bc](https://github.com/sirtheta/CustomerManagement/commit/869f3bc4a2ac19c56c1a16004af550813f67e14e))

## [1.2.0](https://github.com/sirtheta/CustomerManagement/compare/customer-management-v1.1.1...customer-management-v1.2.0) (2026-08-27)


### Features

* **dashboard:** show scheduled invoices ([559843b](https://github.com/sirtheta/CustomerManagement/commit/559843be3ae093fac3d19bbc6c9cdb813f26a988))
* **invoices:** add percentage discounts ([afdedf6](https://github.com/sirtheta/CustomerManagement/commit/afdedf6e601da4bbbcb8a33491a04dee216a07df)), closes [#59](https://github.com/sirtheta/CustomerManagement/issues/59)
* **logs:** admin log export from the UI ([#40](https://github.com/sirtheta/CustomerManagement/issues/40)) ([e5a1e08](https://github.com/sirtheta/CustomerManagement/commit/e5a1e080172812f605ac0dfa2e5e5bfa850248bf))


### Bug Fixes

* **ci:** publish versioned image tags ([d56e7b3](https://github.com/sirtheta/CustomerManagement/commit/d56e7b3b47edf803deeeda94715aa8e75e6d1525))
* **dashboard:** limit scheduled customer query ([89487bf](https://github.com/sirtheta/CustomerManagement/commit/89487bf0c6619f3930214758eb35cbe4bf4ef507))
* **invoices:** log automatic email sends ([fc9a8df](https://github.com/sirtheta/CustomerManagement/commit/fc9a8dfa134f04b8b0a305fbb41974eb853d78b6))
* **layout:** use wider desktop content area ([93bf481](https://github.com/sirtheta/CustomerManagement/commit/93bf481d602d72b07a3e717b1f8111f6461c5bb5))
* **logs:** capture pino output instead of silently dropping it ([#42](https://github.com/sirtheta/CustomerManagement/issues/42)) ([024aaae](https://github.com/sirtheta/CustomerManagement/commit/024aaaee1d07562b0733ea895a5c313a8721c50a))
* **logs:** make path assertion portable ([eabd897](https://github.com/sirtheta/CustomerManagement/commit/eabd8978f54c302f0671bdab285600067d0fc081))

## [1.1.1](https://github.com/sirtheta/CustomerManagement/compare/customer-management-v1.1.0...customer-management-v1.1.1) (2026-08-05)


### Bug Fixes

* **settings:** cache the GitHub release lookup independent of request-time APIs ([#30](https://github.com/sirtheta/CustomerManagement/issues/30)) ([d231055](https://github.com/sirtheta/CustomerManagement/commit/d231055d402ebb834b65424d1f1e099d1f0ac8e5))

## [1.1.0](https://github.com/sirtheta/CustomerManagement/compare/customer-management-v1.0.1...customer-management-v1.1.0) (2026-08-04)


### Features

* **auth:** add self-service password reset and email-invite for new users ([4a4eddd](https://github.com/sirtheta/CustomerManagement/commit/4a4eddd90119a9a278a53f4ca12ccbc551d83871))
* **auth:** reject passwords found in known data breaches ([e189d2a](https://github.com/sirtheta/CustomerManagement/commit/e189d2a5078ad13f238bb88607855dbf4c8ee6b5))
* **invoices:** replace arrow-based item reordering with drag-and-drop ([95876df](https://github.com/sirtheta/CustomerManagement/commit/95876dfab73cd767f20c6d45b1c75e858d5af851))
* **marketing:** add lightbox, WordPress-hosted images, and Features proposal ([04d71b8](https://github.com/sirtheta/CustomerManagement/commit/04d71b8150c1f0ded4e43d5f7df0ced905348dd8))


### Bug Fixes

* **auth:** reject passwords longer than bcrypt's 72-byte limit ([29b954e](https://github.com/sirtheta/CustomerManagement/commit/29b954edca8ef35c775bedd0399fd81fadf690c4))
* **settings:** match release-please's component-prefixed tags in update check ([2400a1c](https://github.com/sirtheta/CustomerManagement/commit/2400a1c10e6c69a658a6d06c9bfcb817abd397af))
* **theme:** forward CSP nonce to next-themes' own script ([#29](https://github.com/sirtheta/CustomerManagement/issues/29)) ([d842b11](https://github.com/sirtheta/CustomerManagement/commit/d842b11e670603d26771644f7b232b04d50b6a66))

## [1.0.1](https://github.com/sirtheta/CustomerManagement/compare/customer-management-v1.0.0...customer-management-v1.0.1) (2026-07-29)


### Bug Fixes

* **invoices,quotes:** use full page width on document detail pages ([8c71785](https://github.com/sirtheta/CustomerManagement/commit/8c71785cf27905ac380883e4fbaeeb17acf46780))
* **settings:** drop GitHub PAT requirement for update check ([56a7845](https://github.com/sirtheta/CustomerManagement/commit/56a7845cfd109ce43cee7f4db56407fb3b63d0d1))

## [1.0.0](https://github.com/sirtheta/CustomerManagement/compare/customer-management-v1.0.0...customer-management-v2.0.0) (2026-07-27)


### ⚠ BREAKING CHANGES

* drop CustomerManagement.web subfolder from CI, releases

### Miscellaneous Chores

* drop CustomerManagement.web subfolder from CI, releases ([0827e02](https://github.com/sirtheta/CustomerManagement/commit/0827e02aae604a1cdfbc1023d2a8e5e50c84012e))

## [0.1.23](https://github.com/sirtheta/CustomerManagement/compare/web-v0.1.22...web-v0.1.23) (2026-07-19)


### Features

* **settings:** allow a separate SMTP sender address ([#120](https://github.com/sirtheta/CustomerManagement/issues/120)) ([cf1b667](https://github.com/sirtheta/CustomerManagement/commit/cf1b667e54c6ce0e27f2117982f4eb2e52226a21))
* **web:** add Playwright e2e test setup ([#118](https://github.com/sirtheta/CustomerManagement/issues/118)) ([a0a3c19](https://github.com/sirtheta/CustomerManagement/commit/a0a3c192ca861b44a7934b04c60913fc09c34b3e))

## [0.1.22](https://github.com/sirtheta/CustomerManagement/compare/web-v0.1.21...web-v0.1.22) (2026-07-16)


### Bug Fixes

* **invoices,quotes:** stop delete dialog from hanging on FK errors ([#116](https://github.com/sirtheta/CustomerManagement/issues/116)) ([c08e035](https://github.com/sirtheta/CustomerManagement/commit/c08e0359f82ae424b370d86ffd4e97157a84b347))

## [0.1.21](https://github.com/sirtheta/CustomerManagement/compare/web-v0.1.20...web-v0.1.21) (2026-07-15)


### Features

* **invoices,quotes:** add searchable customer combobox ([a4e3a11](https://github.com/sirtheta/CustomerManagement/commit/a4e3a11c7e66f7289c3010b2e4dafcd707282640))
* **invoices,quotes:** add up/down buttons to reorder line items ([600dc6f](https://github.com/sirtheta/CustomerManagement/commit/600dc6f4245ef4cfe434c7de13c75b82c1078e01))


### Bug Fixes

* **pdf:** bump document version on edit to bust stale PDF cache ([d98cbff](https://github.com/sirtheta/CustomerManagement/commit/d98cbffc611059e021ea9c0998ace4969c2dfe81))

## [0.1.20](https://github.com/sirtheta/CustomerManagement/compare/web-v0.1.19...web-v0.1.20) (2026-06-27)


### Features

* **accounting:** add visual profit/loss chart to accounting page ([#87](https://github.com/sirtheta/CustomerManagement/issues/87)) ([9c39307](https://github.com/sirtheta/CustomerManagement/commit/9c393077fb411b90077094b390faa07fae920751))


### Bug Fixes

* **invoices:** allow decimal quantities and prices in line item editor ([#88](https://github.com/sirtheta/CustomerManagement/issues/88)) ([04bbada](https://github.com/sirtheta/CustomerManagement/commit/04bbada80c072bf40b1e72d070b76a2544338df2))

## [0.1.19](https://github.com/sirtheta/CustomerManagement/compare/web-v0.1.18...web-v0.1.19) (2026-06-25)


### Bug Fixes

* **analytics:** fix legend colors and icon size in combined category chart ([59c4f9b](https://github.com/sirtheta/CustomerManagement/commit/59c4f9beb857bf1ab5adccd0257d53c3e0534f61))

## [0.1.18](https://github.com/sirtheta/CustomerManagement/compare/web-v0.1.17...web-v0.1.18) (2026-06-24)


### Features

* **analytics:** show combined income+expense totals per category] ([#81](https://github.com/sirtheta/CustomerManagement/issues/81)) ([bc7283b](https://github.com/sirtheta/CustomerManagement/commit/bc7283b5cd46c03f69af53973f8fd47aa467dc8c))

## [0.1.17](https://github.com/sirtheta/CustomerManagement/compare/web-v0.1.16...web-v0.1.17) (2026-06-22)


### Features

* **analytics:** show income/expenses by category instead of invoice… ([#78](https://github.com/sirtheta/CustomerManagement/issues/78)) ([181c500](https://github.com/sirtheta/CustomerManagement/commit/181c5002012a1a77cfd56bf948b6363687922af2))

## [0.1.16](https://github.com/sirtheta/CustomerManagement/compare/web-v0.1.15...web-v0.1.16) (2026-06-21)


### Features

* PDF theme designer, quote PDFs + email sending ([5935d96](https://github.com/sirtheta/CustomerManagement/commit/5935d969c8a8c35402eb4ad3cca3ec880b68f96e))
* **pdf:** add customizable PDF theme designer with live preview ([8ace106](https://github.com/sirtheta/CustomerManagement/commit/8ace10676a4fd61278f88efa01158639e74b3ef5))
* **quotes:** add email sending with PDF and send history ([7c7a0bd](https://github.com/sirtheta/CustomerManagement/commit/7c7a0bd5fcd63fabe98378852b844a680e8c713a))
* **web:** show version status card in settings ([251df8d](https://github.com/sirtheta/CustomerManagement/commit/251df8d647ae1a226c84c39b800c5364c0ea1b97))


### Bug Fixes

* **pdf:** fall back to Helvetica on font load failure; guard send recipient ([927739d](https://github.com/sirtheta/CustomerManagement/commit/927739df54e2d397151878a094a913a5b6e5e76c))
* **web:** authenticate update-check requests to GitHub API ([4974955](https://github.com/sirtheta/CustomerManagement/commit/4974955de2ed5fef17f6499f32afcd24992f7442))
* **web:** authenticate update-check requests to GitHub API ([50811a1](https://github.com/sirtheta/CustomerManagement/commit/50811a1c406da1547fe0c3950a4e6c02148e51a2))

## [0.1.15](https://github.com/sirtheta/CustomerManagement/compare/web-v0.1.14...web-v0.1.15) (2026-06-20)


### Features

* **accounting:** add cash-basis income/expense bookkeeping module ([#73](https://github.com/sirtheta/CustomerManagement/issues/73)) ([bfb2574](https://github.com/sirtheta/CustomerManagement/commit/bfb25747ef7f7204f4a91626f29bfaa10af844ab))

## [0.1.14](https://github.com/sirtheta/CustomerManagement/compare/web-v0.1.13...web-v0.1.14) (2026-06-19)


### Features

* **customers:** add encrypted notes section per customer ([31d21cd](https://github.com/sirtheta/CustomerManagement/commit/31d21cdf89db52678131cbedf96704fb134ec3f3))


### Bug Fixes

* **auth:** extend session to 7 days with sliding refresh ([#57](https://github.com/sirtheta/CustomerManagement/issues/57)) ([21db14f](https://github.com/sirtheta/CustomerManagement/commit/21db14f8fee7e35cc7b5f0abccd8f13384b2151b))
* **docker:** stop Next's SIGTERM handler from racing the DB shutdown ([e72aa97](https://github.com/sirtheta/CustomerManagement/commit/e72aa97d1777b47059bd966e63f3039f95701634))

## [0.1.13](https://github.com/sirtheta/CustomerManagement/compare/web-v0.1.12...web-v0.1.13) (2026-06-15)


### Features

* **analytics:** add drilldown drawer for invoice details ([#50](https://github.com/sirtheta/CustomerManagement/issues/50)) ([6428ad4](https://github.com/sirtheta/CustomerManagement/commit/6428ad4b48690029213e93eb08883f06aab443be))

## [0.1.12](https://github.com/sirtheta/CustomerManagement/compare/web-v0.1.11...web-v0.1.12) (2026-06-13)


### Features

* add calendar picker for dates ([0b09a14](https://github.com/sirtheta/CustomerManagement/commit/0b09a14367cbd25a84a69eb019a35f1463c9119a))
* **customers:** two-column layout on customer detail page ([d9a292b](https://github.com/sirtheta/CustomerManagement/commit/d9a292b2531d0532c6d69427d5e6ce6803b3b3a9))
* **settings:** two-column layout on desktop ([da3a375](https://github.com/sirtheta/CustomerManagement/commit/da3a3756365b2e137cbbb0af53693d005d721535))


### Bug Fixes

* **audit:** log audit-write failures instead of swallowing them ([851b6af](https://github.com/sirtheta/CustomerManagement/commit/851b6af9ed6f425ecb0e03127a6974c80aa80cfb))
* **customers:** move Bearbeiten into card and add Neue Offerte button ([0b1b7e9](https://github.com/sirtheta/CustomerManagement/commit/0b1b7e938aa81d411bfd86a250f1803650d50618))
* **customers:** scope detail "show all" links by customerId ([bcd90c1](https://github.com/sirtheta/CustomerManagement/commit/bcd90c12c8776f4d618e8eb40aa5ff0f1e27576b))
* **customers:** stay on customer detail after save ([2dcd86f](https://github.com/sirtheta/CustomerManagement/commit/2dcd86fe31091ac23792c8e377b2b53febb0a14d))
* **invoices,quotes:** cancel/save in edit returns to document view ([af4bdcc](https://github.com/sirtheta/CustomerManagement/commit/af4bdcc0b08220a764c5f82679dceaa687943ddd))
* **invoices,quotes:** preserve customer origin through edit ([344b69a](https://github.com/sirtheta/CustomerManagement/commit/344b69a90a35ff373356649bbcf1f05e9c08171b))
* **invoices:** preserve customer context through edit flow ([842a5f9](https://github.com/sirtheta/CustomerManagement/commit/842a5f9c22d228ab25b5621e4badeb471de21761))
* **quotes:** preserve customer context through edit flow ([d25c885](https://github.com/sirtheta/CustomerManagement/commit/d25c885a8b9b4173b83311e118998db98f1a282e))
* remove nativ button warning ([2ff5ae5](https://github.com/sirtheta/CustomerManagement/commit/2ff5ae5550c6f53161ace94b0f2010be14e7483c))


### Performance Improvements

* **customers:** bound invoice/quote lists on detail page ([9931da3](https://github.com/sirtheta/CustomerManagement/commit/9931da37480f4400f92412104fdef5aca9ae188f))
* **db:** index Item.invoiceId/quoteId and Document.customerId ([eea4d18](https://github.com/sirtheta/CustomerManagement/commit/eea4d18befbca0789101557eaf35e8a7abd71c10))
* **layout:** drop per-request state checks already run by cron ([aa30698](https://github.com/sirtheta/CustomerManagement/commit/aa306984eb88aa07576c98f340dce893047354ed))

## [0.1.11](https://github.com/sirtheta/CustomerManagement/compare/web-v0.1.10...web-v0.1.11) (2026-06-12)


### Features

* add notification intervall settings ([80e1444](https://github.com/sirtheta/CustomerManagement/commit/80e14447659e85305dc725b023a651224606799a))
* **cache:** replace in-memory PDF cache with disk-based cache ([ba30061](https://github.com/sirtheta/CustomerManagement/commit/ba3006102574507f5e3a4174330f78ca416e0cd9))
* **config:** centralize magic numbers in lib/config.ts ([84972d3](https://github.com/sirtheta/CustomerManagement/commit/84972d3e762444130f8b87de3b60396135114d81))
* **logging:** add server-side error logging and try/catch to actions ([47953e6](https://github.com/sirtheta/CustomerManagement/commit/47953e6fe2c99dd58304f5898daaa8200cac3b47))
* **notifications:** add daily email and Telegram notifications for overdue invoices and pending reviews ([cc02adf](https://github.com/sirtheta/CustomerManagement/commit/cc02adf7861ec6960ce80230658bd16b12514292))
* **notifications:** add daily email and Telegram notifications for overdue invoices and pending reviews ([0b3a263](https://github.com/sirtheta/CustomerManagement/commit/0b3a2634301b239d548f8367f44bdb3c5bd20ea1))
* **security:** add CSP/HSTS headers and self-service password change ([64a571b](https://github.com/sirtheta/CustomerManagement/commit/64a571b64fd0ff24f70922a4d234d7b55dafb2f8))
* **security:** encrypt secrets at rest and hash TOTP backup codes ([0e877b4](https://github.com/sirtheta/CustomerManagement/commit/0e877b4ce93c93cc895ef7c3621c524d6f5cd7c0))
* **security:** nonce-based CSP and consolidate file/password helpers ([47cb3cd](https://github.com/sirtheta/CustomerManagement/commit/47cb3cd5535ff70964bb3cd9e5c2e8f9347784d5))
* **test-env:** add Docker test environment with email suppression and nightly reset ([#41](https://github.com/sirtheta/CustomerManagement/issues/41)) ([cc8095a](https://github.com/sirtheta/CustomerManagement/commit/cc8095ab027d4f87a02f282d9540a6843583274b))
* **ux:** add field-level validation errors and aria attributes to forms ([4714ecd](https://github.com/sirtheta/CustomerManagement/commit/4714ecd02de25f81704e44452c20ffd5b104983f))
* **ux:** add skeleton loaders for customer and invoice tables ([b4681ad](https://github.com/sirtheta/CustomerManagement/commit/b4681ad2ebec2ac31a8a8be13f83c3c65e3eaa4a))


### Bug Fixes

* **api:** standardize all API route errors to JSON format ([7aabae2](https://github.com/sirtheta/CustomerManagement/commit/7aabae2e6b4096d186beefa62210b0d460601557))
* **api:** validate export query params with Zod enum schemas ([2262fde](https://github.com/sirtheta/CustomerManagement/commit/2262fde2a29eccb531d88970ff219da1036184bf))
* **api:** validate upload content and stop serving SVG/active content ([eddfc57](https://github.com/sirtheta/CustomerManagement/commit/eddfc578e07de763e89fd2201b5bc76f52d4a42e))
* **audit:** log user management mutations ([6c62ab8](https://github.com/sirtheta/CustomerManagement/commit/6c62ab8eb492d4b333077e4a5c34a5d0dae65f88))
* **auth:** harden login against enumeration, brute force and races ([8bf6df7](https://github.com/sirtheta/CustomerManagement/commit/8bf6df7fd2d618f861b47d749fb381dc03294b87))
* **auth:** harden login against enumeration, brute force and races ([a61cb9c](https://github.com/sirtheta/CustomerManagement/commit/a61cb9ca1ea3cba3b77266d9808048167a99b495))
* **auth:** stop double-counting the login rate limit ([f38626f](https://github.com/sirtheta/CustomerManagement/commit/f38626f4ed61e46501f7699dc15ff885c69dddac))
* **db:** add indexes for frequently queried fields ([ef33f6b](https://github.com/sirtheta/CustomerManagement/commit/ef33f6b4e869f95a4914a6c693dc687e770a3e87))
* **error-handling:** add Next.js error boundaries and fix raw throws ([7aafa38](https://github.com/sirtheta/CustomerManagement/commit/7aafa38fa022ce2f969de479486e2b6f25e50d95))
* make sure to flush pending writes to db on SIGTERM ([91f29f5](https://github.com/sirtheta/CustomerManagement/commit/91f29f5aa10d3b69c5e5e70ef49d153ba1f2a953))
* **notifications:** suppress notifications in test environment and fix post-merge issues ([915172e](https://github.com/sirtheta/CustomerManagement/commit/915172ec1d317c08a92e89e260a259af1bb406f1))
* **notifications:** use shared Prisma client in cron and stamp notified records by ID ([10ed90d](https://github.com/sirtheta/CustomerManagement/commit/10ed90d791423b94f2fcb60252361eda7da447c6))
* password changes for own user only in profile ([32308a2](https://github.com/sirtheta/CustomerManagement/commit/32308a2d10ee2f62ddc721b681c796452b30f5ad))
* **security:** add role-based authorization to document download route ([0ee164f](https://github.com/sirtheta/CustomerManagement/commit/0ee164ffce8fe31082a9502df590e4a7f0d06e17))
* **security:** generate random initial admin password instead of default ([158a9b2](https://github.com/sirtheta/CustomerManagement/commit/158a9b274a5b99b48360f209645cf25e51aecfa7))
* **validation:** reject negative and out-of-range numeric inputs ([ef3fe8c](https://github.com/sirtheta/CustomerManagement/commit/ef3fe8cfd29d590f8b8d9db24b2980756aba9783))

## [0.1.10](https://github.com/sirtheta/CustomerManagement/compare/web-v0.1.9...web-v0.1.10) (2026-06-10)


### Features

* **search:** add live results preview dropdown to global search ([#39](https://github.com/sirtheta/CustomerManagement/issues/39)) ([d7cfeda](https://github.com/sirtheta/CustomerManagement/commit/d7cfeda5a05298aab1cb5cf4ef37f499229a3915))
* Update notification added for admin ([#37](https://github.com/sirtheta/CustomerManagement/issues/37)) ([f634c8a](https://github.com/sirtheta/CustomerManagement/commit/f634c8abd2c6a5ccd0de255e31f1e281b81e2cf0))


### Bug Fixes

* change totp to 2FA ([0dc0d2b](https://github.com/sirtheta/CustomerManagement/commit/0dc0d2b0d42bc45f9d5241ba291dac35f2041ac0))
* **invoices:** show item description on mobile detail view ([#40](https://github.com/sirtheta/CustomerManagement/issues/40)) ([ea0eca2](https://github.com/sirtheta/CustomerManagement/commit/ea0eca2e2ea00bf04334c370754d43febbb3a8ec))

## [0.1.9](https://github.com/sirtheta/CustomerManagement/compare/web-v0.1.8...web-v0.1.9) (2026-06-09)


### Bug Fixes

* do not delete last admin guard ([c40a815](https://github.com/sirtheta/CustomerManagement/commit/c40a815b30e812929c0a0962984bdb68a7ffd5d0))

## [0.1.8](https://github.com/sirtheta/CustomerManagement/compare/web-v0.1.7...web-v0.1.8) (2026-06-08)


### Features

* add logging ([4657134](https://github.com/sirtheta/CustomerManagement/commit/4657134b2ca7a279dc6e33ff2e95bbb6b830c969))
* removed button "Details" invoice and quotes directly with link accessible ([67ba17f](https://github.com/sirtheta/CustomerManagement/commit/67ba17fd4c26e5f2a6986fb0246c0b64d9f2a7d7))
* server-side pagination and sortable columns for all list views ([#14](https://github.com/sirtheta/CustomerManagement/issues/14)) ([2cf0fd0](https://github.com/sirtheta/CustomerManagement/commit/2cf0fd05b64c128d3d2d9d32c1a449106d9aeb0c))


### Bug Fixes

* at least one admin user must be active ([2db11e9](https://github.com/sirtheta/CustomerManagement/commit/2db11e90e9faf0382d9b2cc7d4dc796fec1b46cd))
* breadcrumbs ([79ef43f](https://github.com/sirtheta/CustomerManagement/commit/79ef43f4f7ea5432ca18edb06911dab3a5a434b8))
* db migration ([d207f23](https://github.com/sirtheta/CustomerManagement/commit/d207f23da97be90459764be29426d9438f26a7e0))
* increases text area for service input ([0cbb223](https://github.com/sirtheta/CustomerManagement/commit/0cbb223e860e0346addfaf40baa111e78754f958))
* invoice and woutes link in customer view ([51b2d4d](https://github.com/sirtheta/CustomerManagement/commit/51b2d4d3a779a8c604e576a6108ae5002bbafeec))
* no autofill for search fields ([f571977](https://github.com/sirtheta/CustomerManagement/commit/f5719778922ae44b1cbee9e7119d6c82cc437572))
* usermanagement ([c16313a](https://github.com/sirtheta/CustomerManagement/commit/c16313a9c3fba9ceffbd610af5975a18c63aad61))

## [0.1.7](https://github.com/sirtheta/CustomerManagement/compare/web-v0.1.6...web-v0.1.7) (2026-06-07)


### Features

* add testbutton for smtp settings ([b6dabed](https://github.com/sirtheta/CustomerManagement/commit/b6dabed834ee07d3edd2b71f3b32844b10554dce))
* implements search for all kind of things... ([cf0a9a7](https://github.com/sirtheta/CustomerManagement/commit/cf0a9a7a98e9cd63e538de40ff20b7f3fe85d2fd))


### Bug Fixes

* input on mobile for services improved ([8ea6dd2](https://github.com/sirtheta/CustomerManagement/commit/8ea6dd250816ad04dba4d48ed58d0f7c4e7a15b7))
* mobile editing and saving of invoices ([4d37c86](https://github.com/sirtheta/CustomerManagement/commit/4d37c86f18c163627106779986e9e0242ea65ac2))
* use crypto module for random totp secret backup codes ([1bdd57f](https://github.com/sirtheta/CustomerManagement/commit/1bdd57f4ffbf423558bbfb4c062de324576eb38b))

## [0.1.6](https://github.com/sirtheta/CustomerManagement/compare/web-v0.1.5...web-v0.1.6) (2026-06-07)


### Features

* auto check for yearly invoice ([66d572b](https://github.com/sirtheta/CustomerManagement/commit/66d572b98a300fbe87fe22392f910982578d2725))
* customer view with invoices ([6cc0060](https://github.com/sirtheta/CustomerManagement/commit/6cc006008f5220a06ce959db90ecf7945581c578))
* email sending in app ([1811cbf](https://github.com/sirtheta/CustomerManagement/commit/1811cbf08aad49c7fab40f39103fc3fab2471803))
* eye/eye off for password field, deactivate autofill on totp code input ([0d915ab](https://github.com/sirtheta/CustomerManagement/commit/0d915abda2c1fb8010ccc9b30eb9607fbfbb8bb2))


### Bug Fixes

* show toast on password change and generate totp backup codes ([73c3cf8](https://github.com/sirtheta/CustomerManagement/commit/73c3cf89fb8d85cd5c30614f3f79ef4723fa5c74))

## [0.1.5](https://github.com/sirtheta/CustomerManagement/compare/web-v0.1.4...web-v0.1.5) (2026-06-07)


### Bug Fixes

* DB seed ([19b9edd](https://github.com/sirtheta/CustomerManagement/commit/19b9edd62d7ef502ae50902b30fa37a56c0db07e))
* initial DB seed ([9152ca3](https://github.com/sirtheta/CustomerManagement/commit/9152ca323875aed0f9383bd545291b915dadb938))

## [0.1.4](https://github.com/sirtheta/CustomerManagement/compare/web-v0.1.3...web-v0.1.4) (2026-06-07)


### Bug Fixes

* move shadcn to devDependencies and fix standalone copy layers ([cf9cd62](https://github.com/sirtheta/CustomerManagement/commit/cf9cd62cae3788688f8fb26462984494f9ab0a7d))
* package size optimized ([142e3e0](https://github.com/sirtheta/CustomerManagement/commit/142e3e0c5d5867f80c5827638529cd21907e1d0d))

## [0.1.3](https://github.com/sirtheta/CustomerManagement/compare/web-v0.1.2...web-v0.1.3) (2026-06-06)


### Features

* add version of app to footer ([7e4e99b](https://github.com/sirtheta/CustomerManagement/commit/7e4e99bdcd7872940cb838e82b15883f86229488))

## [0.1.2](https://github.com/sirtheta/CustomerManagement/compare/web-v0.1.1...web-v0.1.2) (2026-06-06)


### Bug Fixes

* display of customer name if no company is set ([4f3967b](https://github.com/sirtheta/CustomerManagement/commit/4f3967b661711d214a740e9d510be87de258c6df))
* proper migration from .net db ([bf88987](https://github.com/sirtheta/CustomerManagement/commit/bf88987110e513b53f3f68ad7154eba8cc82787a))

## [0.1.1](https://github.com/sirtheta/CustomerManagement/compare/web-v0.1.0...web-v0.1.1) (2026-06-06)


### Bug Fixes

* add node-addon-api to devDependencies for sharp source build on ARM64 ([#3](https://github.com/sirtheta/CustomerManagement/issues/3)) ([f3e6068](https://github.com/sirtheta/CustomerManagement/commit/f3e60688d63edd9efadd7a94a47c813d66b3b092))
