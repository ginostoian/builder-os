import type { ComponentType } from "react";
import BestQuotingSoftwareForBuildersUk from "./best-quoting-software-for-builders-uk";
import BuildertrendUk from "./buildertrend-uk";
import BuildxactUk from "./buildxact-uk";
import HowToPriceBuildingWork from "./how-to-price-building-work";
import HowToQuoteAKitchenExtension from "./how-to-quote-a-kitchen-extension";
import PoweredNowAlternatives from "./powered-now-alternatives";
import ProvisionalSumVsPcSum from "./provisional-sum-vs-pc-sum";
import StagePaymentsForBuildingWork from "./stage-payments-for-building-work";
import TradifyAlternativesForBuilders from "./tradify-alternatives-for-builders";
import VariationOrderTemplateUk from "./variation-order-template-uk";

/** Article bodies by slug. Each slug must also be in BLOG_ARTICLES (src/lib/content/articles.ts). */
export const ARTICLE_BODIES: Record<string, ComponentType> = {
  "provisional-sum-vs-pc-sum": ProvisionalSumVsPcSum,
  "powered-now-alternatives": PoweredNowAlternatives,
  "buildxact-uk": BuildxactUk,
    "how-to-quote-a-kitchen-extension": HowToQuoteAKitchenExtension,
  "how-to-price-building-work": HowToPriceBuildingWork,
  "stage-payments-for-building-work": StagePaymentsForBuildingWork,
  "variation-order-template-uk": VariationOrderTemplateUk,
  "best-quoting-software-for-builders-uk": BestQuotingSoftwareForBuildersUk,
  "tradify-alternatives-for-builders": TradifyAlternativesForBuilders,
  "buildertrend-uk": BuildertrendUk,
};
