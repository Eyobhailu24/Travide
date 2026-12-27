import Link from "next/link";

export const dynamic = "force-dynamic";

export default function PrivacyPage() {
  const support = process.env.SUPPORT_EMAIL;
  return <main className="mx-auto max-w-2xl space-y-5 px-6 py-12 leading-relaxed">
    <Link href="/" className="font-semibold text-primary">Travide</Link>
    <h1 className="text-3xl font-semibold tracking-tight">Privacy and subscription terms</h1>
    <p>Travide uses your contact details to verify and manage your account. Location is requested to help find boarding points. You can enter an origin without granting location permission. Map search and walking directions use Google Maps services.</p>
    <p>Route reviews can be read by other passengers. Guider photos are private while pending review. Published terminal photos can be viewed as part of the approved route. You can change your profile or request deletion from account settings.</p>
    <p>The seven-day trial starts after account verification and requires no payment. Once it ends, a subscription is required for journey search. The store or checkout shows the actual price and renewal terms before payment. Account deletion does not cancel subscriptions you manage through your app store.</p>
    {support && <p>Support <a href={`mailto:${support}`} className="underline">{support}</a></p>}
  </main>;
}
