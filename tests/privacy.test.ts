import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..");
const features = readFileSync(path.join(root, "src/components/features.tsx"), "utf8");
const privacy = readFileSync(path.join(root, "src/app/privacy/page.tsx"), "utf8");
const readme = readFileSync(path.join(root, "README.md"), "utf8");

describe("voice privacy wording and consent", () => {
  it("never claims voice audio stays on the device", () => {
    expect(features).not.toMatch(/Nothing leaves your phone/i);
    expect(features).not.toMatch(/voice[^.]*stays on (?:your|the) device/i);
    expect(features).toMatch(/voice uses your browser&apos;s speech service and asks first/i);
    expect(features).toMatch(/Typed text stays on this device/i);
  });

  it("requires explicit consent before voice recognition starts", () => {
    // The Start/Allow button is disabled until the checkbox is ticked.
    expect(features).toMatch(/data-testid="voice-consent-check"/);
    expect(features).toMatch(/disabled=\{!voiceAck\}/);
    expect(features).toMatch(/data-testid="voice-consent-allow"/);
    // Opening the mic without consent opens the consent sheet instead.
    expect(features).toMatch(/if \(!voiceConsent\) \{[\s\S]*?setVoiceSheetOpen\(true\);\s*return;/);
    // Requests on-device processing where the browser supports it.
    expect(features).toMatch(/if \("processLocally" in rec\) rec\.processLocally = true;/);
    expect(features).toMatch(/browser may send voice audio to its speech service/i);
  });

  it("discloses the voice exception in the privacy page and README", () => {
    expect(privacy).toMatch(/browser&apos;s\s+speech recognition may send audio/i);
    expect(privacy).toMatch(/Voice audio/i);
    expect(privacy).toMatch(/asks for your consent first/i);
    expect(readme).toMatch(/voice/i);
    expect(readme).toMatch(/consent/i);
  });
});
