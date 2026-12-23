import React, { useState } from "react";
import { Container, Row, Col, Stack } from "react-bootstrap";
import {
  AmbientProvider,
  AmbientPanel,
  AmbientButton,
  AmbientKnob,
  AmbientSwitch,
} from "@ambientcss/components";

export default function App() {
  const [gain, setGain] = useState(50);
  const [armed, setArmed] = useState(false);

  return (
    <AmbientProvider
      className="amb-surface"
      style={{ minHeight: "100vh" }}
      theme={{ lightHue: 220, lightSaturation: 14, lumeHue: 190, keyLight: 0.9, fillLight: 0.72 }}
    >
      <Container className="py-5">
        <Row className="justify-content-center">
          <Col xs="auto">
            <AmbientPanel style={{ padding: 24 }}>
              <Stack gap={3} className="align-items-center">
                <AmbientButton>Play</AmbientButton>
                <AmbientSwitch label="Arm" value={armed} onChange={setArmed} led="#ef4444" />
                <AmbientKnob label="Gain" value={gain} onChange={setGain} />
              </Stack>
            </AmbientPanel>
          </Col>
        </Row>
      </Container>
    </AmbientProvider>
  );
}
