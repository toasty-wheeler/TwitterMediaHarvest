/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import type {
  DownloadSettings,
  FeatureSettings,
  HarvestHealthRecord,
  ShareMenuSettings,
  SolutionQuotaCollection,
  V4Statistics,
  WarningSettings,
  XTransactionIdCollection,
} from '#schema'

export interface LocalStorageSchema
  extends
    FeatureSettings,
    DownloadSettings,
    V4Statistics,
    WarningSettings,
    SolutionQuotaCollection,
    XTransactionIdCollection,
    HarvestHealthRecord,
    ShareMenuSettings {}
