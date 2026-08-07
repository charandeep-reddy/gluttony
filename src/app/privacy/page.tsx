import type { Metadata } from "next";
import { LegalPage, LegalSection } from "@/components/legal-page";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "What Gluttony collects, why, and how you can control it.",
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="August 6, 2026">
      <p>
        Gluttony is a personal food journal operated by <strong className="text-foreground">[OPERATOR NAME]</strong>.{" "}
        This policy explains what information is collected, why, and the choices you have.
      </p>

      <LegalSection title="Information we collect">
        <p>
          <strong className="text-foreground">Account details.</strong> To sign in you provide an email
          address and a password. Sign-in is handled on our own servers — your password is stored only
          as a salted hash, and is never shared with a third-party authentication provider. You may
          also choose a username and display name for your public profile.
        </p>
        <p>
          <strong className="text-foreground">Journal content.</strong> Everything you log — cities,
          places, visits, dish notes, ratings, reviews, and photos you upload — is stored on our
          servers and shown according to the visibility you choose.
        </p>
        <p>
          <strong className="text-foreground">Social graph.</strong> The people you follow, your
          close-friends list, and your invite groups are stored so the app can show you feeds and
          invite people to rooms.
        </p>
        <p>
          <strong className="text-foreground">Room activity.</strong> Rooms you host and votes cast in
          rooms. Guests can vote anonymously without an account; those votes are tied to a
          cookie-stored identifier and the room only.
        </p>
        <p>
          <strong className="text-foreground">Usage events.</strong> We collect limited first-party
          analytics events (such as pages visited and buttons tapped) to understand how the app is
          used. We do not use third-party advertising or tracking networks.
        </p>
      </LegalSection>

      <LegalSection title="Cookies">
        <p>
          We use a session cookie to keep you signed in, a one-year cookie to remember anonymous
          poll guests, and a small cookie for your theme preference. All are essential to the
          service; there is no third-party cookie advertising.
        </p>
      </LegalSection>

      <LegalSection title="Where your data lives">
        <p>
          Your data is stored with our hosting providers: Neon (Postgres database and sign-in) and
          Supabase (photo storage and live room voting). Photos are stored in a publicly readable
          bucket — anyone with a photo&apos;s URL can view it. We require these providers to process
          your data only on our behalf.
        </p>
      </LegalSection>

      <LegalSection title="What is public">
        <p>
          Places, cities, and visits you mark <strong className="text-foreground">public</strong> are
          visible to anyone. Visits marked <strong className="text-foreground">close friends</strong> are
          visible only to people on your close-friends list. Your profile, saved lists, and follower
          counts are public.
        </p>
      </LegalSection>

      <LegalSection title="Deleting your account">
        <p>
          You can delete your account from the profile page. This removes your account, profile,
          groups, room memberships, votes, and rooms you host. Journal entries you posted (visits,
          dishes, places) remain on the site as part of the journal; they are no longer tied to your
          account.
        </p>
      </LegalSection>

      <LegalSection title="Your rights">
        <p>
          You can access, correct, or delete your data at any time from your profile. To request an
          export or raise any privacy concern, email{" "}
          <a className="font-medium text-primary hover:underline" href="mailto:[CONTACT EMAIL]">
            [CONTACT EMAIL]
          </a>
          . We will respond within a reasonable time.
        </p>
      </LegalSection>

      <LegalSection title="Children">
        <p>
          Gluttony is not directed at children under 13, and we do not knowingly collect their
          information. Contact us at [CONTACT EMAIL] if you believe a child has provided data.
        </p>
      </LegalSection>

      <LegalSection title="Changes">
        <p>
          If this policy changes, we will update the &ldquo;last updated&rdquo; date above and, for
          significant changes, notify you when you next sign in.
        </p>
      </LegalSection>

      <LegalSection title="Contact">
        <p>
          Questions about this policy: [OPERATOR NAME], [CONTACT EMAIL], [COUNTRY].
        </p>
      </LegalSection>
    </LegalPage>
  );
}
