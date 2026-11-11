import { useEffect, useState } from "react";
import type { ProfileModule } from "../model/modules";
import {
  designHeight,
  designWidth,
  MODULE_SIZES,
  sizeKey,
} from "../lib/gridMetrics";
import type { ModuleSize } from "../model/types";
import { ProfileModuleView } from "../ui/modules/ProfileModuleView";
import type { LabFixture } from "./fixtures/figma";
import { localProfileApi } from "./localProfileApi";
import { coverAt } from "./mockData";

const DESIGN_FILES = import.meta.glob<string>("./design/*.png", {
  eager: true,
  query: "?url",
  import: "default",
});

const FIXTURES = import.meta.glob<LabFixture>("./fixtures/*.fixture.ts", {
  eager: true,
  import: "fixture",
});

const DESIGN_NAMES: Record<string, string> = {
  "1x1": "narrow",
  "2x1": "wide",
};

const LAB_BACKGROUND = "#141416";
const MOCK_FIXTURE_EXTRAS = {
  avatarUrls: [coverAt(18), coverAt(16)],
  partnerName: "zeroxone",
};

function designOf(type: string, size: ModuleSize): string | undefined {
  const name = DESIGN_NAMES[sizeKey(size)];
  return name ? DESIGN_FILES[`./design/${type}.${name}.png`] : undefined;
}

function Card({ fixture, size }: { fixture: LabFixture; size: ModuleSize }) {
  return (
    <div
      data-lab-card={`${fixture.module.type}.${sizeKey(size)}`}
      style={{ width: designWidth(size.w), height: designHeight(size.h) }}
      className="shrink-0 overflow-hidden"
    >
      <ProfileModuleView
        module={fixture.module}
        size={size}
        avatarUrls={fixture.avatarUrls}
        partnerName={fixture.partnerName}
      />
    </div>
  );
}

function parseSize(value: string | null): ModuleSize | null {
  return MODULE_SIZES.find((size) => sizeKey(size) === value) ?? null;
}

function designFixtures(): LabFixture[] {
  return Object.values(FIXTURES);
}

export function ProfileLab() {
  const params = new URLSearchParams(window.location.search);
  const only = params.get("module");
  const onlySize = parseSize(params.get("size"));
  const compare = params.get("compare") !== "0";
  const designData = params.get("data") === "design";
  const [fixtures, setFixtures] = useState<LabFixture[]>(() =>
    designData ? designFixtures() : [],
  );

  useEffect(() => {
    if (designData) return;
    void localProfileApi.getProfilePreviews().then((answer) =>
      setFixtures(
        answer.items.map((module: ProfileModule) => ({
          module,
          ...MOCK_FIXTURE_EXTRAS,
        })),
      ),
    );
  }, [designData]);

  const shown = fixtures.filter(
    (fixture) => !only || fixture.module.type === only,
  );
  const sizes = onlySize ? [onlySize] : MODULE_SIZES;

  return (
    <main
      className="min-h-screen p-6 text-white"
      style={{ background: LAB_BACKGROUND }}
    >
      <div className="flex flex-col gap-10">
        {shown.map((fixture) => (
          <section key={fixture.module.type} className="flex flex-col gap-3">
            {only ? null : (
              <h2 className="m-0 text-[13px] font-[500] text-white/40">
                {fixture.module.type}
              </h2>
            )}
            <div className="flex flex-wrap items-start gap-6">
              {sizes.map((size) => {
                const design = compare
                  ? designOf(fixture.module.type, size)
                  : undefined;
                return (
                  <div key={sizeKey(size)} className="flex items-start gap-3">
                    <Card fixture={fixture} size={size} />
                    {design ? (
                      <img
                        src={design}
                        alt=""
                        data-lab-design={`${fixture.module.type}.${sizeKey(size)}`}
                        style={{ width: designWidth(size.w) }}
                        className="shrink-0"
                      />
                    ) : null}
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
