import React from 'react';
import renderer, {act, type ReactTestRenderer} from 'react-test-renderer';
import {Modal, TextInput} from 'react-native';
import {Provider} from 'react-redux';
import {configureStore} from '@reduxjs/toolkit';
import auth from '../src/store/slices/authSlice';
import device from '../src/store/slices/deviceSlice';
import pick from '../src/store/slices/pickSlice';
import scanner, {scannerActions} from '../src/store/slices/scannerSlice';
import sim from '../src/store/slices/simSlice';
import {ManualEntrySheet} from '../src/components/modals/ManualEntrySheet';
import {LiveCamera, type CameraState} from '../src/components/camera/LiveCamera';
import {scanRunner} from '../src/services/scan/scanRunner';

jest.mock('../src/services/scan/scanRunner', () => ({
  scanRunner: {submitManual: jest.fn()},
}));

jest.mock('../src/services/camera/cameraCapability', () => ({
  requestCameraPermission: jest.fn(() => Promise.resolve('granted')),
}));

const submitManual = scanRunner.submitManual as jest.Mock;

function makeStore() {
  return configureStore({
    reducer: {auth, device, pick, scanner, sim},
    middleware: g => g({serializableCheck: false}),
  });
}

function byTestId(tree: ReactTestRenderer, id: string) {
  return tree.root.find(n => n.props.testID === id && typeof n.type !== 'string');
}

describe('ManualEntrySheet', () => {
  beforeEach(() => jest.clearAllMocks());

  function renderSheet() {
    const store = makeStore();
    // Auto scan mode keeps the decoder armed on every scan screen.
    store.dispatch(scannerActions.scanStart());
    let tree!: ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <Provider store={store}>
          <ManualEntrySheet />
        </Provider>,
      );
    });
    act(() => {
      store.dispatch(scannerActions.openManual('bag'));
    });
    return {store, tree};
  }

  it('input stays editable while the camera decoder is armed', () => {
    const {tree} = renderSheet();
    const input = tree.root.findByType(TextInput);
    expect(input.props.editable).not.toBe(false);
    expect(input.props.showSoftInputOnFocus).toBe(true);
  });

  it('focuses the input once the modal window is shown', () => {
    const {tree} = renderSheet();
    const input = tree.root.findByType(TextInput);
    const focus = jest.spyOn(input.instance, 'focus');
    act(() => {
      tree.root.findByType(Modal).props.onShow();
    });
    expect(focus).toHaveBeenCalled();
  });

  it('keeps typed case and blocks empty submit', () => {
    const {store, tree} = renderSheet();
    expect(byTestId(tree, 'manual-confirm').props.disabled).toBe(true);
    act(() => {
      tree.root.findByType(TextInput).props.onChangeText('Rack-D1-Slot3 (Ravi Kumar)');
    });
    expect(store.getState().scanner.manualValue).toBe('Rack-D1-Slot3 (Ravi Kumar)');
    expect(byTestId(tree, 'manual-confirm').props.disabled).toBe(false);
  });

  it('shows backend rejection inline and keeps the value for retry', async () => {
    submitManual.mockResolvedValue({ok: false, kind: 'error', title: 'Invalid code', message: 'Invalid order/package'});
    const {store, tree} = renderSheet();
    act(() => {
      tree.root.findByType(TextInput).props.onChangeText('BAG-X');
    });
    await act(async () => {
      await byTestId(tree, 'manual-confirm').props.onPress();
    });
    expect(submitManual).toHaveBeenCalledWith('BAG-X', 'bag');
    expect(store.getState().scanner.manualOpen).toBe(true);
    expect(store.getState().scanner.manualValue).toBe('BAG-X');
    expect(JSON.stringify(tree.toJSON())).toContain('Invalid order/package');
  });

  it('closes after a validated code', async () => {
    submitManual.mockResolvedValue({ok: true});
    const {store, tree} = renderSheet();
    act(() => {
      tree.root.findByType(TextInput).props.onChangeText('BAG-25-M-4471');
    });
    await act(async () => {
      await byTestId(tree, 'manual-confirm').props.onPress();
    });
    expect(store.getState().scanner.manualOpen).toBe(false);
  });

  it('cancel and Android back both close the sheet', () => {
    const {store, tree} = renderSheet();
    act(() => {
      byTestId(tree, 'manual-cancel').props.onPress();
    });
    expect(store.getState().scanner.manualOpen).toBe(false);

    act(() => {
      store.dispatch(scannerActions.openManual('rack'));
    });
    act(() => {
      tree.root.findByType(Modal).props.onRequestClose();
    });
    expect(store.getState().scanner.manualOpen).toBe(false);
  });
});

describe('LiveCamera torch + lifecycle', () => {
  afterEach(() => {
    (globalThis as any).__cameraDevices = undefined;
  });

  async function renderCamera(props: Partial<React.ComponentProps<typeof LiveCamera>> = {}) {
    const states: CameraState[] = [];
    const onCodeScanned = jest.fn();
    let tree!: ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <LiveCamera
          torchOn
          enableCodeScanner
          onCodeScanned={onCodeScanned}
          onStateChange={s => states.push(s)}
          {...props}
        />,
      );
    });
    const camera = () => tree.root.find(n => n.type === ('Camera' as any));
    return {tree, camera, states, onCodeScanned};
  }

  it('only requests the torch after the camera session has started', async () => {
    const {camera, states} = await renderCamera();
    expect(camera().props.torch).toBe('off');
    act(() => camera().props.onStarted());
    expect(camera().props.torch).toBe('on');
    expect(states[states.length - 1]).toEqual({status: 'ready', hasTorch: true, message: undefined});

    act(() => camera().props.onStopped());
    expect(camera().props.torch).toBe('off');
  });

  it('prefers the back lens that has a flash unit', async () => {
    (globalThis as any).__cameraDevices = [
      {id: 'macro', position: 'back', hasTorch: false},
      {id: 'main', position: 'back', hasTorch: true},
    ];
    const {camera} = await renderCamera();
    expect(camera().props.device.id).toBe('main');
  });

  it('reports no torch on devices without a flash and never lights it', async () => {
    (globalThis as any).__cameraDevices = [{id: 'x', position: 'back', hasTorch: false}];
    const {camera, states} = await renderCamera();
    act(() => camera().props.onStarted());
    expect(camera().props.torch).toBe('off');
    expect(states[states.length - 1].hasTorch).toBe(false);
  });

  it('drops torch availability when the device rejects it', async () => {
    const {camera, states} = await renderCamera();
    act(() => camera().props.onStarted());
    act(() => camera().props.onError({code: 'device/flash-not-available', message: 'no flash'}));
    expect(camera().props.torch).toBe('off');
    expect(states[states.length - 1]).toMatchObject({status: 'ready', hasTorch: false});
  });

  it('decodes only while running and active, and de-duplicates frames', async () => {
    const {camera, tree, onCodeScanned} = await renderCamera();
    const frame = [{value: 'BAG-25-M-4471', type: 'qr'}];
    act(() => camera().props.codeScanner.onCodeScanned(frame));
    expect(onCodeScanned).not.toHaveBeenCalled();

    act(() => camera().props.onStarted());
    act(() => camera().props.codeScanner.onCodeScanned(frame));
    act(() => camera().props.codeScanner.onCodeScanned(frame));
    expect(onCodeScanned).toHaveBeenCalledTimes(1);

    await act(async () => {
      tree.update(
        <LiveCamera torchOn enableCodeScanner codeScannerActive={false} onCodeScanned={onCodeScanned} />,
      );
    });
    act(() => camera().props.codeScanner.onCodeScanned([{value: 'OTHER', type: 'qr'}]));
    expect(onCodeScanned).toHaveBeenCalledTimes(1);
  });
});
