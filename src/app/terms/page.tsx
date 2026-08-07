import type { Metadata } from "next";
import { LegalPage, LegalSection } from "@/components/legal-page";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "The rules for using Gluttony.",
};

export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service" updated="August 6, 2026">
      <p>
        These terms govern your use of Gluttony, the personal food journal operated by{" "}
        <strong className="text-foreground">[OPERATOR NAME]</strong>. By creating an account or using
        the service, you agree to these terms.
      </p>

      <LegalSection title="The service">
        <p>
          Gluttony lets you log meals — places, visits, and dishes — share them with others, and
          decide where to eat together through poll rooms. We may change, suspend, or retire
          features at any time.
        </p>
      </LegalSection>

      <LegalSection title="Accounts">
        <p>
          You are responsible for keeping your sign-in credentials secure and for everything done
          with your account. You must be at least 13 years old to use the service. You may not
          create accounts for other people without their consent, or use the service where doing so
          violates local law.
        </p>
      </LegalSection>

      <LegalSection title="Your content">
        <p>
          You own the content you post. You grant us a non-exclusive license to store, display, and
          process it in order to provide the service. You confirm you have the right to post what
          you post — for example, photos you upload must be yours to share.
        </p>
        <p>
          Content you mark public may be shown to anyone, including through search engines. Set
          visibility carefully before posting.
        </p>
      </LegalSection>

      <LegalSection title="Acceptable use">
        <p>
          Do not use Gluttony to post unlawful, harassing, or abusive content; to impersonate
          others; to spam or scrape at scale; to attempt to break or bypass security (including the
          anonymous-vote rate limits); or to interfere with the service for others. We may remove
          content or suspend accounts that violate these rules.
        </p>
      </LegalSection>

      <LegalSection title="Rooms and anonymous voting">
        <p>
          Rooms are open by invitation or shared link. Guests may vote without an account, subject
          to rate limits. Vote counts are shown live and are intended to help groups decide, not as
          a formal poll of record.
        </p>
      </LegalSection>

      <LegalSection title="Third-party links and content">
        <p>
          The service links to external sites such as Google Maps and may display stock imagery from
          Unsplash. We are not responsible for third-party content or practices.
        </p>
      </LegalSection>

      <LegalSection title="Intellectual property">
        <p>
          The Gluttony name, logo, and interface are the property of [OPERATOR NAME]. You may not
          copy, modify, or redistribute them without permission.
        </p>
      </LegalSection>

      <LegalSection title="Disclaimers and liability">
        <p>
          The service is provided &ldquo;as is&rdquo; without warranties of any kind. To the maximum
          extent permitted by law in [COUNTRY], [OPERATOR NAME] is not liable for indirect,
          incidental, or consequential damages arising from your use of the service.
        </p>
      </LegalSection>

      <LegalSection title="Termination">
        <p>
          You can delete your account at any time from your profile. We may terminate or suspend
          access for violations of these terms, and we may stop offering the service entirely.
        </p>
      </LegalSection>

      <LegalSection title="Changes to these terms">
        <p>
          We may update these terms from time to time. Significant changes will be announced when
          you next sign in; continued use after changes take effect means you accept the updated
          terms.
        </p>
      </LegalSection>

      <LegalSection title="Contact">
        <p>
          Questions about these terms: [OPERATOR NAME], [CONTACT EMAIL], [COUNTRY].
        </p>
      </LegalSection>
    </LegalPage>
  );
}
