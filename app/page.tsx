import { Assistant } from "@/components/Assistant";
import { SiteFooter } from "@/components/SiteFooter";
import { FAQ, SITE } from "@/lib/site";

/** Structured data for search engines: the app itself and the FAQ shown on the page. */
const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebApplication",
      name: SITE.name,
      url: SITE.url,
      description: SITE.description,
      applicationCategory: "HealthApplication",
      operatingSystem: "Any",
      inLanguage: ["en", "hi", "bn", "mr", "ta", "te", "pa"],
      offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
      areaServed: { "@type": "Country", name: "India" },
    },
    {
      "@type": "FAQPage",
      mainEntity: FAQ.map((item) => ({ "@type": "Question", name: item.q, acceptedAnswer: { "@type": "Answer", text: item.a } })),
    },
  ],
};

/** The single page: structured data for search engines, then the interactive assistant with a server-rendered footer. */
export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        // Escape "<" so no string in the payload can close the script element.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }}
      />
      <Assistant footer={<SiteFooter />} />
    </>
  );
}
