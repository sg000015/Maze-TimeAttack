const appUser = 'timeattack_app';
const appPassword = 'CHANGE_ME';

const timeattackDb = db.getSiblingDB('timeattack');
const sampleProblem = {
    _id: 'maze-01',
    title: '샘플 미로 01',
    imagePath: '/problems/maze-01.svg',
    answers: ['north', '북쪽'],
    timeLimitSeconds: 90,
    hint: '시작 지점에서 위쪽 통로를 먼저 확인하세요.',
    isActive: true,
    releaseAt: null,
};

try {
    timeattackDb.createUser({
        user: appUser,
        pwd: appPassword,
        roles: [{ role: 'readWrite', db: 'timeattack' }],
    });
} catch (error) {
    const message = error?.message ?? String(error);

    if (!message.includes('already exists')) {
        throw error;
    }

    timeattackDb.updateUser(appUser, {
        pwd: appPassword,
        roles: [{ role: 'readWrite', db: 'timeattack' }],
    });
}

timeattackDb.problems.updateOne(
    { _id: sampleProblem._id },
    {
        $set: {
            ...sampleProblem,
            updatedAt: new Date(),
        },
        $setOnInsert: {
            createdAt: new Date(),
        },
    },
    { upsert: true },
);

printjson({
    database: timeattackDb.getName(),
    collections: timeattackDb.getCollectionNames(),
    sampleProblemId: sampleProblem._id,
    appUser,
});