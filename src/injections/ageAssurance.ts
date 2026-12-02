/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
/**
 * Page-world entry, registered by the service worker only while
 * "Auto-reveal sensitive media" is on (see serviceWorker/ageAssurance.ts).
 */
import { installAgeAssuranceBypass } from './ageAssuranceBypass'

installAgeAssuranceBypass(window)
