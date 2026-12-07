declare module "newman" {
    export interface NewmanFailure {
        source?: { name?: string };
        error?: { test?: string; message?: string };
    }

    export interface NewmanSummary {
        run: {
            failures?: NewmanFailure[];
            stats?: {
                requests?: { total?: number; failed?: number };
                assertions?: { total?: number; failed?: number };
            };
        };
    }

    export interface NewmanRunOptions {
        collection: string;
        environment?: string;
        reporters?: string[];
        envVar?: Array<{ key: string; value: string }>;
    }

    const newman: {
        run(
            options: NewmanRunOptions,
            callback: (err: Error | null, summary: NewmanSummary) => void
        ): unknown;
    };

    export default newman;
}
