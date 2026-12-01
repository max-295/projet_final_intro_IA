import { useCallback, useRef, useState } from 'react';
import { CarSpecModal } from './components/CarSpecModal';
import { DragRaceRoom } from './components/DragRaceRoom';
import { MuseumViewport } from './components/MuseumViewport';
import { LAMBORGHINI_CARS, LamborghiniCar } from './data/lamborghiniCars';
import { CarModelStatusInfo, ModelLoadStatus } from './engine/modelLoader';
import { MuseumSceneController } from './engine/museumScene';

export default function App() {
  const [activeCar, setActiveCar] = useState<LamborghiniCar | null>(null);
  const [inDragRace, setInDragRace] = useState(false);
  const [car1Id, setCar1Id] = useState<string>('2023-lamborghini-invencible');
  const [car2Id, setCar2Id] = useState<string>('2013-lamborghini-veneno');
  const [modelStatusMap, setModelStatusMap] = useState<Record<string, CarModelStatusInfo>>({});

  const museumControllerRef = useRef<MuseumSceneController | null>(null);

  const handleModelStatusChange = useCallback(
    (carId: string, status: ModelLoadStatus, errorMessage?: string) => {
      setModelStatusMap((prev) => ({
        ...prev,
        [carId]: {
          carId,
          status,
          errorMessage
        }
      }));
    },
    []
  );

  const handleEnterDragRace = () => {
    setActiveCar(null);
    setInDragRace(true);
  };

  const handleExitDragRace = () => {
    setInDragRace(false);
    museumControllerRef.current?.stepBackFromPortal();
  };

  const handleLaunchDragRaceFromSpec = (carId: string) => {
    setCar1Id(carId);
    setActiveCar(null);
    setInDragRace(true);
  };

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#090b10]">
      <MuseumViewport
        cars={LAMBORGHINI_CARS}
        paused={Boolean(activeCar) || inDragRace}
        modelStatusMap={modelStatusMap}
        onSelectCar={(car) => setActiveCar(car)}
        onEnterDragRace={handleEnterDragRace}
        onModelStatusChange={handleModelStatusChange}
        controllerRef={museumControllerRef}
      />

      <CarSpecModal
        car={activeCar}
        selectedP1Id={car1Id}
        selectedP2Id={car2Id}
        onClose={() => setActiveCar(null)}
        onPickP1={(id) => setCar1Id(id)}
        onPickP2={(id) => setCar2Id(id)}
        onLaunchDragRace={handleLaunchDragRaceFromSpec}
      />

      {inDragRace && (
        <DragRaceRoom
          cars={LAMBORGHINI_CARS}
          car1Id={car1Id}
          car2Id={car2Id}
          onChangeCar1={setCar1Id}
          onChangeCar2={setCar2Id}
          onExitToMuseum={handleExitDragRace}
        />
      )}
    </main>
  );
}
