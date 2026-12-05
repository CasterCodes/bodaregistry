import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Usb, Network, Cloud } from "lucide-react";
import { toast } from "sonner";

const OPTIONS = [
  {
    icon: Usb,
    title: "USB transfer",
    description: "Transfer records without internet using a USB drive.",
  },
  {
    icon: Network,
    title: "Local network",
    description: "Connect installations over a local office network.",
  },
  {
    icon: Cloud,
    title: "Cloud synchronization",
    description: "Connect installations through the internet.",
  },
];

export default function Connections() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-text-primary">
          Organization connections
        </h1>
        <p className="mt-1 text-sm text-text-secondary">
          Add another installation when your association grows. The first
          installation creates your organization's identity.
        </p>
      </div>

      <Card>
        <CardContent className="flex items-center justify-between p-5">
          <div>
            <p className="font-medium text-text-primary">Main association office</p>
            <p className="text-xs text-text-muted">
              Primary local installation
            </p>
          </div>
          <span className="rounded-[2px] bg-success/10 px-2 py-0.5 text-xs font-medium text-success">
            Current
          </span>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        {OPTIONS.map((option) => {
          const Icon = option.icon;
          return (
            <Card key={option.title}>
              <CardContent className="p-5">
                <div className="flex h-10 w-10 items-center justify-center rounded-[2px] bg-primary/10">
                  <Icon className="h-5 w-5 text-primary" />
                </div>
                <p className="mt-3 font-medium text-text-primary">
                  {option.title}
                </p>
                <p className="mt-1 text-sm text-text-secondary">
                  {option.description}
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-4 w-full"
                  onClick={() => toast.info("Connections are coming soon")}
                >
                  Add another installation
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
