import { StateCard } from "./Telemetry";

export interface FiveGState {
  status: string;

  core: {
    amf: string;
    smf: string;
    upf: string;
  };

  radio: {
    gnb_connected: boolean;
    gnb_count: number | null;
    ran_ues: number | null;
  };

  subscriber: {
    registered: boolean;
    registered_ues: number | null;
    amf_sessions: number | null;
  };

  session: {
    pdu_active: boolean;
    smf_sessions: number | null;
    upf_sessions: number | null;
  };

  traffic: {
    n3_rx_packets: number | null;
    n3_tx_packets: number | null;
  };
}

export function FiveGPanel({
  data,
}: {
  data: FiveGState;
}) {
  return (
    <section className="live-section">
      <div className="section-heading">
        <div>
          <div className="section-kicker">
            LIVE TELEMETRY
          </div>
          <h2>5G System State</h2>
        </div>

        <span
          className={
            data.status === "healthy"
              ? "overall-state healthy-state"
              : "overall-state degraded-state"
          }
        >
          {data.status.toUpperCase()}
        </span>
      </div>

      <div className="telemetry-grid">
        <StateCard
          title="AMF"
          value={data.core.amf.toUpperCase()}
          state={
            data.core.amf === "up" ? "good" : "bad"
          }
        />

        <StateCard
          title="SMF"
          value={data.core.smf.toUpperCase()}
          state={
            data.core.smf === "up" ? "good" : "bad"
          }
        />

        <StateCard
          title="UPF"
          value={data.core.upf.toUpperCase()}
          state={
            data.core.upf === "up" ? "good" : "bad"
          }
        />

        <StateCard
          title="gNB"
          value={
            data.radio.gnb_connected
              ? "CONNECTED"
              : "DISCONNECTED"
          }
          state={
            data.radio.gnb_connected ? "good" : "bad"
          }
          subtitle={`Count: ${
            data.radio.gnb_count ?? "-"
          }`}
        />

        <StateCard
          title="Registered UEs"
          value={data.subscriber.registered_ues ?? "-"}
          state={
            data.subscriber.registered ? "good" : "bad"
          }
          subtitle={`RAN UEs: ${
            data.radio.ran_ues ?? "-"
          }`}
        />

        <StateCard
          title="PDU Session"
          value={
            data.session.pdu_active
              ? "ACTIVE"
              : "INACTIVE"
          }
          state={
            data.session.pdu_active ? "good" : "bad"
          }
          subtitle={
            `SMF ${data.session.smf_sessions ?? "-"} / ` +
            `UPF ${data.session.upf_sessions ?? "-"}`
          }
        />

      </div>
    </section>
  );
}
