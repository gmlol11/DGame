import { GameDialog } from './GameDialog';

export function OnboardingModal({ onClose }: { onClose: () => void }) {
  return (
    <GameDialog title="Как играть" onClose={onClose} compact>
      <div className="nav-help">
        <section>
          <h3>Как ходить</h3>
          <p>Нажми на свободную клетку. На клавиатуре работают стрелки и WASD.</p>
        </section>
        <section>
          <h3>Как починить объект</h3>
          <p>Выбери объект на карте. Переведи слова, измени код и запусти его. Если застрянешь, попроси подсказку у спутника.</p>
        </section>
        <section>
          <h3>Как закончить уровень</h3>
          <p>Когда путь откроется, дойди до синего портала. Изученные слова и правила можно повторить в Кодексе.</p>
        </section>
      </div>
      <div className="nav-actions nav-centered">
        <button className="nav-primary" type="button" onClick={onClose}>Вернуться в игру</button>
      </div>
    </GameDialog>
  );
}
